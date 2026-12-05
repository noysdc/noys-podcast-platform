import { getPodcastConfig } from "./github.js";
import { loadEpisodes } from "./episodes.js";
import { serveAudio } from "./audio.js";
import { isPublicOriginConfigured } from "./config.js";
import { sendScheduledAnalyticsReport } from "./telegram.js";

async function record(env, podcastId, type, target, status, details) {
  await env.DB.prepare(`INSERT INTO system_checks(podcast_id,check_type,target,status,details)
    VALUES(?,?,?,?,?)`).bind(podcastId || null, type, target, status, String(details || "").slice(0, 500)).run();
}

async function notifyAdmin(env, message) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_CHAT_ID) return false;
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_ADMIN_CHAT_ID, text: message, disable_web_page_preview: true })
  });
  if (!response.ok) throw new Error(`Telegram alert failed (HTTP ${response.status}).`);
  return true;
}

async function updateAlertState(env, podcastId, issues) {
  const previous = await env.DB.prepare(`SELECT status FROM system_checks
    WHERE check_type='database' AND target='scheduled-alert-state'
    ORDER BY check_id DESC LIMIT 1`).first();
  if (issues.length && previous?.status !== "error") {
    const details = issues.map(issue => `• ${issue}`).join("\n");
    await notifyAdmin(env, `🚨 هشدار سلامت Podcast Platform\n\n${details}\n\nبرای جزئیات بیشتر، بخش «آمار و گزارش‌ها ← سلامت سرویس» را در ربات باز کن.`);
    await record(env, podcastId, "database", "scheduled-alert-state", "error", details);
  } else if (!issues.length && previous?.status === "error") {
    await notifyAdmin(env, "🟢 سرویس Podcast Platform دوباره سالم است. بررسی زمان‌بندی‌شدهٔ اخیر بدون خطا انجام شد.");
    await record(env, podcastId, "database", "scheduled-alert-state", "ok", "All scheduled health checks recovered.");
  }
}

export async function runScheduledChecks(env) {
  if (!env.DB) return { ok: false, reason: "database_binding_missing" };
  const slug = env.PRIMARY_PODCAST_SLUG || "sample";
  const origin = String(env.PUBLIC_ORIGIN || "").replace(/\/$/, "");
  let podcastId = null;
  const issues = [];
  try {
    await env.DB.prepare("SELECT 1 AS ok").first();
    const row = await env.DB.prepare("SELECT podcast_id FROM podcasts WHERE slug=? LIMIT 1").bind(slug).first();
    podcastId = row?.podcast_id || null;
    await record(env, podcastId, "database", "D1", "ok", "Database query succeeded.");
  } catch (error) {
    console.error("Scheduled database check failed", error);
    try { await notifyAdmin(env, `🚨 هشدار سلامت Podcast Platform\n\nاتصال به پایگاه داده D1 ناموفق بود: ${error.message}`); } catch (notifyError) { console.error("Could not send database alert", notifyError); }
    return { ok: false, reason: "database_check_failed" };
  }

  if (!isPublicOriginConfigured(env.PUBLIC_ORIGIN)) {
    const issue = "آدرس عمومی Worker (PUBLIC_ORIGIN) تنظیم نشده است.";
    await record(env, podcastId, "rss", "PUBLIC_ORIGIN", "error", issue);
    try { await updateAlertState(env, podcastId, [issue]); } catch (error) { console.error("Could not update health alert state", error); }
    return { ok: false, reason: "public_origin_missing" };
  }

  try {
    const response = await fetch(`${origin}/${slug}/feed.xml`, {
      headers: { "User-Agent": "Podcast Platform-Health-Check/1.0", Accept: "application/rss+xml" },
      signal: AbortSignal.timeout(15000)
    });
    const body = response.ok ? await response.text() : "";
    const valid = response.ok && /<rss\\b|<feed\\b/i.test(body);
    await record(env, podcastId, "rss", `${origin}/${slug}/feed.xml`, valid ? "ok" : "error",
      valid ? `HTTP ${response.status}; feed document detected.` : `Feed check failed with HTTP ${response.status}.`);
    if (!valid) issues.push(`فید RSS پاسخ معتبر نداد (HTTP ${response.status}).`);
  } catch (error) {
    await record(env, podcastId, "rss", `${origin}/${slug}/feed.xml`, "error", error.message);
    issues.push(`بررسی فید RSS ناموفق بود: ${error.message}`);
  }

  try {
    const show = await getPodcastConfig(env, slug);
    const episodes = await loadEpisodes(env, show);
    const episode = episodes[0];
    if (!episode) {
      await record(env, podcastId, "audio", "latest published episode", "warning", "No published episode is available for an audio-origin check.");
      issues.push("هنوز اپیزود منتشرشده‌ای برای بررسی فایل صوتی وجود ندارد.");
    } else {
      const request = new Request(new URL(episode.audio.path, origin), {
        method: "HEAD",
        headers: { "User-Agent": "Podcast Platform-Health-Check/1.0" }
      });
      const response = await serveAudio(request, env, episode);
      const valid = response.ok && Number(response.headers.get("content-length") || 0) > 0;
      await record(env, podcastId, "audio", episode.episode_id, valid ? "ok" : "error",
        valid ? `HEAD returned HTTP ${response.status}; audio length is available.` : `Audio HEAD check failed with HTTP ${response.status}.`);
      if (!valid) issues.push(`بررسی فایل صوتی اپیزود ${episode.episode_id} ناموفق بود (HTTP ${response.status}).`);
    }
  } catch (error) {
    await record(env, podcastId, "audio", "latest published episode", "error", error.message);
    issues.push(`بررسی فایل صوتی ناموفق بود: ${error.message}`);
  }

  try { await updateAlertState(env, podcastId, issues); }
  catch (error) { console.error("Could not update health alert state", error); }
  return { ok: issues.length === 0, issues };
}

export async function runScheduledAnalyticsReport(env, days) {
  try {
    return await sendScheduledAnalyticsReport(env, days);
  } catch (error) {
    console.error("Scheduled analytics report failed", error);
    try { await notifyAdmin(env, `⚠️ گزارش زمان‌بندی‌شدهٔ Podcast Platform ارسال نشد.\n${error.message}`); }
    catch (notifyError) { console.error("Could not report analytics delivery failure", notifyError); }
    return { ok: false, reason: "report_delivery_failed" };
  }
}
