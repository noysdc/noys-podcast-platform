import { parse, stringify } from "yaml";
import { renderDailyChart, renderRankChart } from "./telegram-charts.js";
import { fetchFeed, parseFeed, validatePublicFeedUrl } from "./external.js";
import { feedRedirectPaths, validateRedirectDestination } from "./redirects.js";

const API = "https://api.github.com";
const root = env => env.PODCASTS_PATH || "podcasts";
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}
function apiHeaders(env, write = false) {
  const token = write ? env.GITHUB_WRITE_TOKEN : (env.GITHUB_TOKEN || env.GITHUB_WRITE_TOKEN);
  if (!token) throw new Error(write ? "GITHUB_WRITE_TOKEN is not configured." : "GITHUB_TOKEN is not configured.");
  return {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Podcast Platform-Podcast-Telegram",
    Authorization: `Bearer ${token}`
  };
}
function decodeBase64(value) {
  const binary = atob(String(value || "").replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
}
function encodeBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
async function githubGet(env, path) {
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const response = await fetch(url, { headers: apiHeaders(env) });
  if (!response.ok) throw new Error(`GitHub read failed (${response.status}).`);
  const item = await response.json();
  if (Array.isArray(item)) return item;
  return { sha: item.sha, content: decodeBase64(item.content), path: item.path };
}
async function githubWrite(env, path, content, message, sha = null, refreshIndex = true) {
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { ...apiHeaders(env, true), "Content-Type": "application/json" },
    body: JSON.stringify({
      message, content: encodeBase64(content), branch: env.GITHUB_BRANCH || "main",
      ...(sha ? { sha } : {})
    })
  });
  if (response.status === 409 || response.status === 422) throw new Error("CONFLICT");
  if (!response.ok) throw new Error(`GitHub write failed (${response.status}). Check the write token permissions.`);
  const result = await response.json();
  const match = refreshIndex && path.match(/^podcasts\/([a-z0-9][a-z0-9-]{0,79})\/episodes\/[^/]+\.md$/);
  if (match) await refreshEpisodeIndex(env, match[1]);
  return result;
}
async function refreshEpisodeIndex(env, slug) {
  const directoryPath = `${root(env)}/${slug}/episodes`;
  const items = await githubGet(env, directoryPath);
  if (!Array.isArray(items)) throw new Error("Episode directory is unavailable while rebuilding its index.");
  const files = items.filter(item => item.type === "file" && item.name.toLowerCase().endsWith(".md") && item.name.toLowerCase() !== "readme.md" && !item.name.startsWith("_"));
  const episodes = [];
  for (const item of files) {
    try {
      const file = await githubGet(env, item.path);
      const { metadata } = parseDocument(file.content);
      if (metadata.audio?.storage_key && !metadata.audio.browser_download_url) {
        const release = /^release:([^/]+)\/(.+)$/.exec(metadata.audio.storage_key);
        if (release) metadata.audio.browser_download_url = `https://github.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/releases/download/${encodeURIComponent(release[1])}/${encodeURIComponent(release[2])}`;
      }
      episodes.push({ file: item.name, metadata });
    } catch (error) {
      console.warn("Skipping invalid episode while rebuilding index", item.name, String(error.message || error));
    }
  }
  episodes.sort((a, b) => String(b.metadata.published_at || "").localeCompare(String(a.metadata.published_at || "")));
  const indexPath = `${root(env)}/${slug}/episodes.json`;
  let sha = null;
  try { sha = (await githubGet(env, indexPath)).sha; } catch {}
  await githubWrite(env, indexPath, JSON.stringify({ version: 1, podcast_slug: slug, episodes }, null, 2) + "\n", "Telegram: rebuild episode index", sha, false);
}
function parseDocument(source) {
  if (!source.startsWith("---\n")) throw new Error("ساختار فایل Markdown معتبر نیست.");
  const end = source.indexOf("\n---", 4);
  if (end < 0) throw new Error("بخش اطلاعات YAML در فایل بسته نشده است.");
  return { metadata: parse(source.slice(4, end), { schema: "core", uniqueKeys: true }), body: source.slice(end + 4) };
}
function renderDocument(metadata, body) {
  return `---\n${stringify(metadata, { lineWidth: 0 }).trimEnd()}\n---${body.startsWith("\n") ? "" : "\n"}${body}`;
}
function safeFileBase(value) {
  const base = String(value || "").replace(/\.[^.]+$/, "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,89}$/.test(base)) {
    throw new Error("نام فایل صوتی باید انگلیسی و فقط شامل حروف، عدد، نقطه، خط تیره یا زیرخط باشد.");
  }
  return base;
}
function keyboard(rows) {
  return { inline_keyboard: rows };
}
async function telegram(env, method, payload) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`Telegram API ${method} failed (${response.status}).`);
  return response.json();
}
async function send(env, chatId, text, replyMarkup) {
  return telegram(env, "sendMessage", {
    chat_id: chatId, text, disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {})
  });
}
async function answer(env, callbackId, text = "") {
  return telegram(env, "answerCallbackQuery", { callback_query_id: callbackId, text });
}
async function session(env, chatId) {
  const row = await env.DB.prepare("SELECT state,data_json FROM telegram_sessions WHERE chat_id=?").bind(String(chatId)).first();
  return row ? { state: row.state, data: JSON.parse(row.data_json || "{}") } : null;
}
async function saveSession(env, chatId, state, data = {}) {
  await env.DB.prepare(`INSERT INTO telegram_sessions(chat_id,state,data_json) VALUES(?,?,?)
    ON CONFLICT(chat_id) DO UPDATE SET state=excluded.state,data_json=excluded.data_json,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(String(chatId), state, JSON.stringify(data)).run();
}
async function clearSession(env, chatId) {
  await env.DB.prepare("DELETE FROM telegram_sessions WHERE chat_id=?").bind(String(chatId)).run();
}
function key() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function makeAction(env, path, sha) {
  const actionKey = key();
  await env.DB.prepare("INSERT INTO telegram_actions(action_key,file_path,content_sha,expires_at) VALUES(?,?,?,?)")
    .bind(actionKey, path, sha, new Date(Date.now() + 15 * 60 * 1000).toISOString()).run();
  return actionKey;
}
async function getAction(env, actionKey) {
  return env.DB.prepare("SELECT file_path,content_sha FROM telegram_actions WHERE action_key=? AND expires_at>?")
    .bind(actionKey, new Date().toISOString()).first();
}
async function listEpisodeFiles(env, slug) {
  const items = await githubGet(env, `${root(env)}/${slug}/episodes`);
  if (!Array.isArray(items)) throw new Error("پوشهٔ اپیزودها پیدا نشد.");
  const files = items.filter(x => x.type === "file" && x.name.endsWith(".md") && !x.name.startsWith("_") && x.name.toLowerCase() !== "readme.md");
  const result = [];
  for (const item of files) {
    const file = await githubGet(env, item.path);
    try {
      const { metadata } = parseDocument(file.content);
      result.push({ path: item.path, sha: file.sha, metadata, filename: item.name });
    } catch { /* malformed files are not offered for editing */ }
  }
  return result.sort((a,b) => String(b.metadata.published_at || "").localeCompare(String(a.metadata.published_at || "")));
}
function mainMenu() {
  return keyboard([
    [{ text: "اپیزودها", callback_data: "menu:episodes" }, { text: "اپیزود جدید", callback_data: "menu:new" }],
    [{ text: "آمار و گزارش‌ها", callback_data: "menu:stats" }],
    [{ text: "راهنما", callback_data: "menu:help" }, { text: "مدیریت پیشرفته", callback_data: "menu:advanced" }]
  ]);
}

function zonedDateKey(timeZone = "UTC", now = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  }
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function analyticsDateRange(days, timeZone = "UTC", now = new Date()) {
  const count = Math.max(1, Math.min(30, Number(days) || 7));
  const end = zonedDateKey(timeZone, now);
  const [year, month, day] = end.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day - (count - 1))).toISOString().slice(0, 10);
  return { start, end, days: count };
}

export async function loadAnalytics(env, slug, days = 7, now = new Date()) {
  const range = analyticsDateRange(days, env.ANALYTICS_TIME_ZONE || "UTC", now);
  const podcast = await env.DB.prepare("SELECT podcast_id,title FROM podcasts WHERE slug=? LIMIT 1").bind(slug).first();
  if (!podcast) return { found: false, range, podcast: null, audio: {}, feed: {}, apps: [], countries: [] };
  const [audio, feed, appRows, countryRows, dailyRows, episodeRows] = await Promise.all([
    env.DB.prepare(`SELECT COALESCE(SUM(request_count),0) AS requests,
      COALESCE(SUM(valid_request_count),0) AS valid_requests,
      COALESCE(SUM(range_request_count),0) AS range_requests,
      COALESCE(SUM(head_request_count),0) AS head_requests,
      COALESCE(SUM(error_count),0) AS errors,
      COALESCE(SUM(bot_filtered_count),0) AS bots,
      COALESCE(SUM(bytes_reported),0) AS bytes
      FROM daily_episode_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ?`)
      .bind(podcast.podcast_id, range.start, range.end).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(request_count),0) AS requests,
      COALESCE(SUM(error_count),0) AS errors
      FROM daily_feed_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ? AND app_key<>'bot'`)
      .bind(podcast.podcast_id, range.start, range.end).first(),
    env.DB.prepare(`SELECT app_key,COALESCE(SUM(valid_request_count),0) AS requests
      FROM daily_episode_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ?
      GROUP BY app_key ORDER BY requests DESC LIMIT 10`)
      .bind(podcast.podcast_id, range.start, range.end).all(),
    env.DB.prepare(`SELECT country_code,COALESCE(SUM(valid_request_count),0) AS requests
      FROM daily_episode_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ?
      GROUP BY country_code ORDER BY requests DESC LIMIT 10`)
      .bind(podcast.podcast_id, range.start, range.end).all(),
    env.DB.prepare(`SELECT stat_date,COALESCE(SUM(valid_request_count),0) AS requests
      FROM daily_episode_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ?
      GROUP BY stat_date ORDER BY stat_date ASC`)
      .bind(podcast.podcast_id, range.start, range.end).all(),
    env.DB.prepare(`SELECT episode_id,COALESCE(SUM(valid_request_count),0) AS requests,
      COALESCE(SUM(range_request_count),0) AS range_requests
      FROM daily_episode_stats WHERE podcast_id=? AND stat_date BETWEEN ? AND ?
      GROUP BY episode_id ORDER BY requests DESC LIMIT 10`)
      .bind(podcast.podcast_id, range.start, range.end).all()
  ]);
  return { found: true, range, podcast, audio: audio || {}, feed: feed || {},
    apps: appRows?.results || [], countries: countryRows?.results || [],
    daily: dailyRows?.results || [], episodes: episodeRows?.results || [] };
}

function count(value) {
  return new Intl.NumberFormat("fa-IR").format(Number(value || 0));
}
function bytesLabel(value) {
  const n = Number(value || 0);
  if (n < 1024) return `${count(n)} بایت`;
  if (n < 1024 ** 2) return `${(n / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلوبایت`;
  if (n < 1024 ** 3) return `${(n / (1024 ** 2)).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} مگابایت`;
  return `${(n / (1024 ** 3)).toLocaleString("fa-IR", { maximumFractionDigits: 2 })} گیگابایت`;
}
const APP_LABELS = {
  "apple-podcasts": "Apple Podcasts", "pocket-casts": "Pocket Casts",
  "podcast-addict": "Podcast Addict", "overcast": "Overcast",
  "castbox": "Castbox", "spotify": "Spotify", "antennapod": "AntennaPod",
  "google-podcasts": "Google Podcasts", "xiaoyuzhou": "小宇宙",
  "unknown": "نامشخص", "bot": "ربات‌ها"
};
function barChart(rows, labelFor = row => row.stat_date.slice(5), width = 10) {
  const values = rows.map(row => Number(row.requests || 0));
  const max = Math.max(1, ...values);
  return rows.map((row, index) => {
    const size = values[index] ? Math.max(1, Math.round(values[index] / max * width)) : 0;
    return `${labelFor(row)}  ${"▇".repeat(size)} ${count(values[index])}`;
  });
}
export function formatAnalyticsMessage(report, days = 7) {
  const period = days === 1 ? "امروز" : days === 30 ? "۳۰ روز اخیر" : "۷ روز اخیر";
  if (!report.found) {
    return "هنوز اطلاعات پادکست در پایگاه داده ثبت نشده است. ابتدا یک بار فید RSS پادکست را باز کن تا شناسه آن ثبت شود.";
  }
  const a = report.audio || {}, f = report.feed || {};
  const appLines = (report.apps || []).filter(x => Number(x.requests) > 0)
    .map(x => `• ${APP_LABELS[x.app_key] || x.app_key}: ${count(x.requests)}`);
  const countryLines = (report.countries || []).filter(x => Number(x.requests) > 0)
    .map(x => `• ${x.country_code === "ZZ" ? "نامشخص" : x.country_code}: ${count(x.requests)}`);
  return [
    `📊 آمار پادکست Podcast Platform | ${period}`,
    `بازه: ${report.range.start} تا ${report.range.end}`,
    "",
    "🎧 شاخص‌های اصلی",
    `• درخواست صوتی غیررباتی موفق: ${count(a.valid_requests)}`,
    `• درخواست‌های کل فایل صوتی: ${count(a.requests)}`,
    `• درخواست‌های فید RSS: ${count(f.requests)}`,
    `• سهم درخواست‌های Range از درخواست‌های موفق: ${count(a.valid_requests ? (a.range_requests / a.valid_requests * 100).toFixed(1) : 0)}٪`,
    `• حجم داده گزارش‌شده: ${bytesLabel(a.bytes)}`,
    `• خطاها / درخواست‌های رباتی: ${count(a.errors)} / ${count(a.bots)}`,
    "",
    "📈 روند روزانه درخواست‌های صوتی موفق",
    ...(report.daily?.length ? barChart(report.daily) : ["• هنوز داده‌ای ثبت نشده است"]),
    "",
    "🏆 اپیزودهای پربازدیدتر (بر اساس درخواست موفق)",
    ...(report.episodes?.length ? report.episodes.map((ep, i) => `${i + 1}. ${String(ep.episode_id).slice(0, 34)} — ${count(ep.requests)} درخواست | Range: ${count(ep.range_requests)}`) : ["• هنوز داده‌ای ثبت نشده است"]),
    "",
    "📡 وضعیت فید RSS",
    `• درخواست‌های غیررباتی: ${count(f.requests)}`,
    `• خطاها: ${count(f.errors)}`,
    "",
    "📱 اپلیکیشن‌های شناسایی‌شده",
    ...(appLines.length ? appLines : ["• هنوز داده‌ای ثبت نشده است"]),
    "",
    "🌍 کشورها",
    ...(countryLines.length ? countryLines : ["• هنوز داده‌ای ثبت نشده است"]),
    "",
    "ℹ️ نمودارها بر پایه درخواست‌های HTTP هستند؛ Range می‌تواند با دریافت بخشی از فایل یا جابه‌جایی در فایل مرتبط باشد، اما ریتنشن و زمان گوش‌دادن را نشان نمی‌دهد. این گزارش تعداد شنونده یکتا یا پخش کامل نیست."
  ].join("\n");
}

async function sendPhoto(env, chatId, photoBytes, caption, replyMarkup) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  const form = new FormData();
  form.set("chat_id", String(chatId));
  form.set("photo", new Blob([photoBytes], { type: "image/png" }), "sample-analytics.png");
  form.set("caption", caption.slice(0, 1000));
  if (replyMarkup) form.set("reply_markup", JSON.stringify(replyMarkup));
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendPhoto`, { method: "POST", body: form });
  if (!response.ok) throw new Error(`Telegram sendPhoto failed (${response.status}).`);
  return response.json();
}
function analyticsKeyboard(days, page = "overview", episodes = []) {
  const pages = [
    [{ text: "نمای کلی", callback_data: `stats:overview:${days}` }, { text: "روند زمانی", callback_data: `stats:trend:${days}` }],
    [{ text: "اپیزودها", callback_data: `stats:episodes:${days}` }, { text: "اپلیکیشن‌ها", callback_data: `stats:apps:${days}` }],
    [{ text: "کشورها", callback_data: `stats:countries:${days}` }, { text: "سلامت سرویس", callback_data: `stats:health:${days}` }],
    [{ text: "امروز", callback_data: `stats:${page}:1` }, { text: "۷ روز", callback_data: `stats:${page}:7` }, { text: "۳۰ روز", callback_data: `stats:${page}:30` }]
  ];
  if (page === "episodes" && episodes.length) {
    for (let i=0;i<episodes.length;i+=2) {
      pages.splice(3,0,episodes.slice(i,i+2).map((ep,j)=>({text:String(ep.episode_id).slice(0,18),callback_data:`stats:ep:${i+j}:${days}`})));
    }
  }
  pages.push([{ text: "بازگشت به منو", callback_data: "menu:home" }]);
  return keyboard(pages);
}
function analyticsCaption(report, days, page) {
  const period = days === 1 ? "امروز" : days === 30 ? "۳۰ روز اخیر" : "۷ روز اخیر";
  const a=report.audio||{},f=report.feed||{};
  const number=v=>new Intl.NumberFormat("fa-IR").format(Number(v||0));
  const labels={overview:"نمای کلی",trend:"روند زمانی",episodes:"تحلیل اپیزودها",apps:"اپلیکیشن‌ها",countries:"کشورها",health:"سلامت سرویس"};
  if(page==="overview") return [
    `📊 تحلیل Podcast Platform | ${labels[page]}`,`بازه: ${period}`,
    `درخواست صوتی موفق: ${number(a.valid_requests)}`,
    `کل درخواست صوتی: ${number(a.requests)}`,
    `درخواست فید: ${number(f.requests)}`,
    `اپیزودهای دارای داده: ${number(report.episodes?.length)}`,
    "نمودار زیر روند روزانه درخواست‌های صوتی موفق را نشان می‌دهد.",
    "این اعداد شنونده یکتا یا پخش کامل نیستند."
  ].join("\n");
  if(page==="trend") return `📈 روند روزانه درخواست‌های صوتی موفق | ${period}\nهر ستون یک روز را نشان می‌دهد. داده‌ها درخواست HTTP هستند، نه تعداد شنونده.`;
  if(page==="episodes") return [`🏆 تحلیل اپیزودها | ${period}`,...(report.episodes||[]).map((e,i)=>`${i+1}. ${e.episode_id}: ${number(e.requests)} درخواست موفق`),"برای جزئیات هر اپیزود از دکمه‌های زیر نمودار استفاده کن."].join("\n");
  if(page==="apps") return [`📱 اپلیکیشن‌های شناسایی‌شده | ${period}`,...(report.apps||[]).map(x=>`${APP_LABELS[x.app_key]||x.app_key}: ${number(x.requests)}`)].join("\n");
  if(page==="countries") return [`🌍 کشورها | ${period}`,...(report.countries||[]).map(x=>`${x.country_code==="ZZ"?"نامشخص":x.country_code}: ${number(x.requests)}`)].join("\n");
  return [
    `🛠 سلامت سرویس | ${period}`,
    `درخواست صوتی: ${number(a.requests)} | موفق غیررباتی: ${number(a.valid_requests)}`,
    `خطاهای صوتی: ${number(a.errors)} | درخواست‌های رباتی: ${number(a.bots)}`,
    `درخواست‌های HEAD: ${number(a.head_requests)} | Range: ${number(a.range_requests)}`,
    `خطاهای فید: ${number(f.errors)} از ${number(f.requests)} درخواست`,
    `حجم گزارش‌شده: ${number(a.bytes)} بایت`,
    "", "آخرین بررسی‌های خودکار سرویس:",
    ...(report.systemChecks?.length ? report.systemChecks.map(check => `${check.status === "ok" ? "🟢" : check.status === "warning" ? "🟡" : "🔴"} ${check.check_type} | ${check.target} | ${check.checked_at}`) : ["هنوز بررسی زمان‌بندی‌شده‌ای ثبت نشده است."]),
    "این شاخص‌ها وضعیت درخواست‌های سرور را نشان می‌دهند."
  ].join("\n");
}
async function showAnalyticsPage(env, chatId, page = "overview", days = 7) {
  try {
    const report = await loadAnalytics(env, env.PRIMARY_PODCAST_SLUG || "sample", days);
    if (!report.found) return send(env, chatId, "هنوز اطلاعات پادکست در پایگاه داده ثبت نشده است.", mainMenu());
    if (page === "health") {
      const checks = await env.DB.prepare("SELECT check_type,target,status,details,checked_at FROM system_checks WHERE podcast_id=? ORDER BY checked_at DESC LIMIT 6")
        .bind(report.podcast.podcast_id).all();
      report.systemChecks = checks?.results || [];
    }
    const caption=analyticsCaption(report,days,page);
    const markup=analyticsKeyboard(days,page,report.episodes||[]);
    let png;
    if(page==="episodes") png=await renderRankChart(report.episodes||[],"TOP EPISODES");
    else if(page==="apps") png=await renderRankChart(report.apps||[],"TOP APPS");
    else if(page==="countries") png=await renderRankChart(report.countries||[],"TOP COUNTRIES");
    else png=await renderDailyChart(report.daily||[]);
    return sendPhoto(env,chatId,png,caption,markup);
  } catch(error) {
    console.error("Telegram analytics page failed",error);
    return send(env,chatId,"ساخت گزارش تصویری با خطا مواجه شد. گزارش متنی موقت:",analyticsKeyboard(days,page));
  }
}
async function showEpisodeAnalytics(env, chatId, index, days=7) {
  try {
    const report=await loadAnalytics(env,env.PRIMARY_PODCAST_SLUG||"sample",days);
    const episode=report.episodes?.[index];
    if(!episode) return send(env,chatId,"این اپیزود در فهرست فعلی پیدا نشد.",analyticsKeyboard(days,"episodes",report.episodes||[]));
    const daily=await env.DB.prepare(`SELECT stat_date,COALESCE(SUM(valid_request_count),0) AS requests
      FROM daily_episode_stats WHERE podcast_id=? AND episode_id=? AND stat_date BETWEEN ? AND ?
      GROUP BY stat_date ORDER BY stat_date ASC`).bind(report.podcast.podcast_id,episode.episode_id,report.range.start,report.range.end).all();
    const png=await renderDailyChart(daily?.results||[]);
    const n=new Intl.NumberFormat("fa-IR").format(Number(episode.requests||0));
    return sendPhoto(env,chatId,png,`🎧 ${episode.episode_id}\nدرخواست صوتی موفق در این بازه: ${n}\nاین شاخص تعداد شنونده یا مدت گوش‌دادن نیست.`,keyboard([
      [{text:"بازگشت به اپیزودها",callback_data:`stats:episodes:${days}`}],
      [{text:"نمای کلی",callback_data:`stats:overview:${days}`}]
    ]));
  } catch(error) {
    console.error("Telegram episode analytics failed",error);
    return send(env,chatId,"جزئیات اپیزود قابل دریافت نبود.",analyticsKeyboard(days,"episodes"));
  }
}

async function loadPrimaryShow(env) {
  const slug = env.PRIMARY_PODCAST_SLUG || "sample";
  const file = await githubGet(env, `${root(env)}/${slug}/show.json`);
  const show = JSON.parse(file.content);
  if (!show.podcast_id || show.slug !== slug) throw new Error("پیکربندی پادکست معتبر نیست.");
  await env.DB.prepare(`INSERT INTO podcasts(podcast_id,slug,title,status) VALUES(?,?,?,?)
    ON CONFLICT(podcast_id) DO UPDATE SET slug=excluded.slug,title=excluded.title,status=excluded.status`)
    .bind(show.podcast_id, show.slug, show.title, show.status || "active").run();
  return show;
}
function advancedMenu() {
  return keyboard([
    [{ text: "ریدایرکت", callback_data: "redirect:menu" }],
    [{ text: "انتقال پادکست به Podcast Platform", callback_data: "import:start" }],
    [{ text: "بازگشت", callback_data: "menu:home" }]
  ]);
}
async function showAdvanced(env, chatId) {
  return send(env, chatId, "مدیریت پیشرفته\n\n«ریدایرکت» برای انتقال فید به هاست جدید است. «انتقال پادکست به Podcast Platform» اطلاعات RSS قدیمی را به پیش‌نویس‌های Markdown تبدیل می‌کند؛ فایل صوتی همچنان باید در GitHub Releases آپلود شود.", advancedMenu());
}
async function showRedirectMenu(env, chatId) {
  const show = await loadPrimaryShow(env);
  const rows = await env.DB.prepare(`SELECT id,source_path,destination_url,status_code,is_active,updated_at
    FROM redirects WHERE podcast_id=? ORDER BY updated_at DESC LIMIT 10`).bind(show.podcast_id).all();
  const rules = rows?.results || [];
  const lines = rules.length ? rules.map(rule => `${rule.is_active ? "🟢 فعال" : "⚪ غیرفعال"} | ${rule.status_code} | ${rule.source_path}\n↳ ${rule.destination_url}`) : ["هنوز هیچ قانون انتقالی ثبت نشده است."];
  const buttons = rules.filter(rule => rule.is_active).map(rule => [{ text: `غیرفعال‌کردن ${rule.source_path.slice(0, 24)}`, callback_data: `redirect:disable:${rule.id}` }]);
  buttons.unshift([{ text: "ساخت ریدایرکت فید", callback_data: "redirect:new" }]);
  if (rules.some(rule => rule.is_active)) buttons.push([{ text: "غیرفعال‌کردن همه قوانین فعال", callback_data: "redirect:disable-all" }]);
  buttons.push([{ text: "تاریخچه", callback_data: "redirect:history" }], [{ text: "بازگشت", callback_data: "menu:advanced" }]);
  return send(env, chatId, `🔀 ریدایرکت پادکست ${show.title}\n\n${lines.join("\n\n")}\n\nقوانین تازه ابتدا غیرفعال ساخته می‌شوند و فقط پس از تأیید متنی نهایی فعال خواهند شد.`, keyboard(buttons));
}
async function startRedirect(env, chatId) {
  const show = await loadPrimaryShow(env);
  const paths = feedRedirectPaths(show.slug, env.PRIMARY_PODCAST_SLUG || "sample");
  await saveSession(env, chatId, "redirect_destination", { slug: show.slug, podcast_id: show.podcast_id, title: show.title, source_paths: paths });
  return send(env, chatId, `انتقال فید پادکست: ${show.title}\nمبدأها:\n${paths.join("\n")}\n\nآدرس کامل RSS هاست مقصد را بفرست. فقط HTTPS عمومی پذیرفته می‌شود. قبل از فعال‌سازی، مقصد بررسی و جزئیات دوباره نمایش داده می‌شود.\n\nبرای لغو: /cancel`);
}
async function activateRedirects(env, chatId, data) {
  const phrase = Number(data.status_code) === 301 ? "تأیید ریدایرکت 301" : "تأیید ریدایرکت 302";
  if (!data.source_paths?.length || !data.destination_url || data.confirmation_phrase !== phrase) throw new Error("اطلاعات تأیید ریدایرکت معتبر نیست.");
  const destination = validateRedirectDestination(data.destination_url, env.PUBLIC_ORIGIN || "");
  const existingByPath = new Map();
  for (const sourcePath of data.source_paths) {
    const existing = await env.DB.prepare("SELECT id,podcast_id,destination_url,status_code,is_active FROM redirects WHERE source_path=? LIMIT 1").bind(sourcePath).first();
    if (existing?.podcast_id && existing.podcast_id !== data.podcast_id) throw new Error(`برای مسیر ${sourcePath} قانون متعلق به پادکست دیگری وجود دارد؛ تغییری اعمال نشد.`);
    existingByPath.set(sourcePath, existing || null);
  }
  for (const sourcePath of data.source_paths) {
    const existing = existingByPath.get(sourcePath);
    const id = existing?.id || crypto.randomUUID();
    const next = { podcast_id: data.podcast_id, source_path: sourcePath, destination_url: destination.toString(), resource_type: "feed", status_code: Number(data.status_code), is_active: 1 };
    if (existing) {
      await env.DB.prepare("UPDATE redirects SET is_active=0 WHERE id=?").bind(id).run();
      await env.DB.prepare(`UPDATE redirects SET podcast_id=?,destination_url=?,resource_type='feed',status_code=?,is_active=0,notes=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
        .bind(data.podcast_id, destination.toString(), Number(data.status_code), "Configured from private Telegram admin.", id).run();
      await env.DB.prepare(`INSERT INTO redirect_audit(redirect_id,action,old_values_json,new_values_json,actor) VALUES(?,'updated',?,?,?)`)
        .bind(id, JSON.stringify(existing), JSON.stringify(next), String(env.TELEGRAM_ADMIN_USER_ID)).run();
    } else {
      await env.DB.prepare(`INSERT INTO redirects(id,podcast_id,source_path,destination_url,resource_type,status_code,is_active,notes,created_by) VALUES(?,?,?,?,'feed',?,0,?,?)`)
        .bind(id, data.podcast_id, sourcePath, destination.toString(), Number(data.status_code), "Configured from private Telegram admin.", String(env.TELEGRAM_ADMIN_USER_ID)).run();
      await env.DB.prepare(`INSERT INTO redirect_audit(redirect_id,action,new_values_json,actor) VALUES(?,'created',?,?)`)
        .bind(id, JSON.stringify({ ...next, is_active: 0 }), String(env.TELEGRAM_ADMIN_USER_ID)).run();
    }
    await env.DB.prepare("UPDATE redirects SET is_active=1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(id).run();
    await env.DB.prepare(`INSERT INTO redirect_audit(redirect_id,action,new_values_json,actor) VALUES(?,'enabled',?,?)`)
      .bind(id, JSON.stringify(next), String(env.TELEGRAM_ADMIN_USER_ID)).run();
  }
  await clearSession(env, chatId);
  return send(env, chatId, `✅ ریدایرکت فعال شد.\nپادکست: ${data.title}\nمبدأها: ${data.source_paths.join(" ، ")}\nمقصد: ${destination}\nنوع: ${data.status_code === 301 ? "دائمی (301)" : "موقت (302)"}\n\nبرنامه‌های پادکست ممکن است 301 را کش کنند؛ غیرفعال‌کردن بعدی تضمین نمی‌کند همهٔ برنامه‌ها به فید قبلی برگردند.`, keyboard([[{ text: "مشاهده وضعیت ریدایرکت", callback_data: "redirect:menu" }], [{ text: "منوی اصلی", callback_data: "menu:home" }]]));
}
async function disableRedirect(env, chatId, id) {
  const rule = await env.DB.prepare("SELECT id,source_path,destination_url,status_code,is_active FROM redirects WHERE id=? LIMIT 1").bind(id).first();
  if (!rule) return send(env, chatId, "قانون ریدایرکت پیدا نشد.", advancedMenu());
  if (Number(rule.is_active) === 1) {
    await env.DB.prepare("UPDATE redirects SET is_active=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(id).run();
    await env.DB.prepare(`INSERT INTO redirect_audit(redirect_id,action,old_values_json,actor) VALUES(?,'disabled',?,?)`)
      .bind(id, JSON.stringify(rule), String(env.TELEGRAM_ADMIN_USER_ID)).run();
  }
  return send(env, chatId, `قانون غیرفعال شد: ${rule.source_path}\nکلاینت‌هایی که 301 را ذخیره کرده‌اند ممکن است همچنان به مقصد قبلی بروند.`, keyboard([[{ text: "بازگشت به ریدایرکت", callback_data: "redirect:menu" }]]));
}
async function disableAllRedirects(env, chatId) {
  const show = await loadPrimaryShow(env);
  const rows = await env.DB.prepare("SELECT id,source_path,destination_url,status_code,is_active FROM redirects WHERE podcast_id=? AND is_active=1")
    .bind(show.podcast_id).all();
  const active = rows?.results || [];
  for (const rule of active) {
    await env.DB.prepare("UPDATE redirects SET is_active=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(rule.id).run();
    await env.DB.prepare("INSERT INTO redirect_audit(redirect_id,action,old_values_json,actor) VALUES(?,'disabled',?,?)")
      .bind(rule.id, JSON.stringify(rule), String(env.TELEGRAM_ADMIN_USER_ID)).run();
  }
  return send(env, chatId, `قوانین فعال غیرفعال شدند: ${active.length}\nتوجه: کلاینت‌هایی که 301 را کش کرده‌اند ممکن است همچنان به مقصد قبلی بروند.`, keyboard([[{ text: "بازگشت به ریدایرکت", callback_data: "redirect:menu" }]]));
}
async function showRedirectHistory(env, chatId) {
  const rows = await env.DB.prepare("SELECT action,redirect_id,actor,created_at FROM redirect_audit ORDER BY audit_id DESC LIMIT 15").all();
  const lines = (rows?.results || []).map(row => `• ${row.created_at} | ${row.action} | ${row.redirect_id} | ${row.actor || "admin"}`);
  return send(env, chatId, `📜 تاریخچه ریدایرکت\n\n${lines.length ? lines.join("\n") : "هنوز رویدادی ثبت نشده است."}`, keyboard([[{ text: "بازگشت", callback_data: "redirect:menu" }]]));
}
async function importIncomingBatch(env, chatId, rawUrl, offset = 0) {
  const safeUrl = validatePublicFeedUrl(rawUrl);
  const { xml, finalUrl } = await fetchFeed(safeUrl.toString());
  const feed = parseFeed(xml);
  const show = await loadPrimaryShow(env);
  const existing = await listEpisodeFiles(env, show.slug);
  const knownGuids = new Set(existing.map(file => String(file.metadata.guid || "")).filter(Boolean));
  const batch = feed.episodes.slice(offset, offset + 25);
  let created = 0, skipped = 0;
  for (const episode of batch) {
    if (!episode.guid || knownGuids.has(episode.guid)) { skipped++; continue; }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(episode.guid));
    const hash = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
    const baseTitle = String(episode.title || "episode").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 42) || "episode";
    const basename = `${baseTitle}-${hash.slice(0, 8)}`;
    const metadata = {
      title: episode.title || "Imported episode", subtitle: "",
      description: episode.description || "توضیحات این اپیزود از فید قبلی دریافت نشده است.",
      release_tag: "", audio_file: "", status: "draft", published_at: episode.published_at || "",
      episode_id: `import-${hash.slice(0, 20)}`, guid: episode.guid, episode_type: "full", explicit: false,
      tags: [], series: { title: "", part: null }, people: [], image: "",
      transcript: { url: "", mime_type: "text/vtt", language: "fa" }, chapters: { items: [] },
      source_enclosure_url: episode.enclosure_url || "", source_link_url: episode.link_url || "",
      internal_notes: `Imported from ${finalUrl}. Original GUID and publication date are preserved. Upload audio to a Podcast Platform GitHub Release, then set release_tag and audio_file before publishing.`
    };
    const body = "\n\n## متن اپیزود\n\n[متن اپیزود پس از انتقال صوت و آماده‌سازی تکمیل شود.]\n";
    try {
      await githubWrite(env, `${root(env)}/${show.slug}/episodes/${basename}.md`, renderDocument(metadata, body), "Telegram: import RSS episode draft", null, false);
      created++; knownGuids.add(episode.guid);
    } catch (error) {
      if (error.message === "CONFLICT") skipped++;
      else throw error;
    }
  }
  if (created > 0) await refreshEpisodeIndex(env, show.slug);
  const nextOffset = offset + batch.length;
  const more = nextOffset < feed.episodes.length;
  if (more) await saveSession(env, chatId, "incoming_import_next", { url: finalUrl, offset: nextOffset });
  else await clearSession(env, chatId);
  const markup = more ? keyboard([[{ text: "واردکردن ۲۵ اپیزود بعدی", callback_data: "import:next" }], [{ text: "منوی اصلی", callback_data: "menu:home" }]]) : mainMenu();
  return send(env, chatId, `📥 انتقال اطلاعات RSS به Podcast Platform\nپادکست مقصد: ${show.title}\nفید مبدأ: ${finalUrl}\nبازه: ${offset + 1} تا ${nextOffset} از ${feed.episodes.length}\nپیش‌نویس ساخته‌شده: ${created}\nتکراری/ردشده: ${skipped}\n\nهمه فایل‌ها پیش‌نویس‌اند و تا آماده‌سازی فایل صوتی و اجرای فرایند انتشار وارد RSS نمی‌شوند. فایل صوتی دانلود یا منتقل نشده است. ${more ? "برای ادامه، دکمهٔ زیر را بزن." : "پس از آماده‌سازی صوت‌ها، ریدایرکت فید قدیمی را در پنل هاست قبلی فعال کن."}`, markup);
}
async function startIncomingImport(env, chatId) {
  await saveSession(env, chatId, "incoming_rss_url", {});
  return send(env, chatId, "آدرس کامل RSS پادکست قبلی را بفرست. فقط فید عمومی HTTPS پذیرفته می‌شود. حداکثر ۲۵ اپیزود در هر مرحله به‌صورت پیش‌نویس وارد می‌شوند. فایل‌های صوتی منتقل نمی‌شوند.\n\nبرای لغو: /cancel");
}

async function showEpisodes(env, chatId) {
  const files = await listEpisodeFiles(env, env.PRIMARY_PODCAST_SLUG || "sample");
  if (!files.length) return send(env, chatId, "هنوز اپیزودی ثبت نشده است.", mainMenu());
  const rows = [];
  for (const file of files.slice(0, 20)) {
    const actionKey = await makeAction(env, file.path, file.sha);
    const status = file.metadata.status || "نامشخص";
    rows.push([{ text: `${String(file.metadata.title || file.filename).slice(0, 45)} · ${status}`, callback_data: `open:${actionKey}` }]);
  }
  rows.push([{ text: "بازگشت", callback_data: "menu:home" }]);
  return send(env, chatId, "اپیزودها (برای ویرایش یکی را انتخاب کن):", keyboard(rows));
}
async function openEpisode(env, chatId, actionKey) {
  const action = await getAction(env, actionKey);
  if (!action) return send(env, chatId, "این دکمه منقضی شده است. فهرست اپیزودها را دوباره باز کن.", mainMenu());
  const file = await githubGet(env, action.file_path);
  if (file.sha !== action.content_sha) return send(env, chatId, "این فایل از زمان نمایش فهرست در GitHub تغییر کرده است. برای جلوگیری از بازنویسی، فهرست را تازه کن.", mainMenu());
  const { metadata } = parseDocument(file.content);
  await saveSession(env, chatId, "editing", { path: action.file_path, sha: file.sha });
  return send(env, chatId,
    `اپیزود: ${metadata.title || action.file_path}\nوضعیت: ${metadata.status || "نامشخص"}\n\nکدام بخش را می‌خواهی ویرایش کنی؟`,
    keyboard([
      [{ text: "عنوان", callback_data: "field:title" }, { text: "توضیحات", callback_data: "field:description" }],
      [{ text: "پیش‌نویس کردن", callback_data: "status:draft" }, { text: "بایگانی", callback_data: "status:archived" }],
      [{ text: "بازگشت به فهرست", callback_data: "menu:episodes" }]
    ])
  );
}
async function updateSelected(env, chatId, value, field) {
  const current = await session(env, chatId);
  if (!current?.data?.path || !current?.data?.sha) return send(env, chatId, "نشست ویرایش منقضی شده است؛ دوباره اپیزود را انتخاب کن.", mainMenu());
  const file = await githubGet(env, current.data.path);
  if (file.sha !== current.data.sha) {
    await clearSession(env, chatId);
    return send(env, chatId, "تغییر در GitHub پیدا شد. برای جلوگیری از حذف تغییرات جدید، ویرایش تلگرام انجام نشد. اپیزود را دوباره انتخاب کن.", mainMenu());
  }
  const { metadata, body } = parseDocument(file.content);
  if (field === "title") metadata.title = value.trim();
  else if (field === "description") metadata.description = value.trim();
  else if (field === "status") metadata.status = value;
  const next = renderDocument(metadata, body);
  try {
    await githubWrite(env, current.data.path, next, `Telegram: update episode ${field}`, file.sha);
  } catch (error) {
    if (error.message === "CONFLICT") return send(env, chatId, "GitHub هم‌زمان تغییر کرده است؛ هیچ تغییری اعمال نشد. دوباره اپیزود را انتخاب کن.", mainMenu());
    throw error;
  }
  await clearSession(env, chatId);
  return send(env, chatId, "تغییر با موفقیت در فایل Markdown ثبت شد. فید پس از پایان زمان کش Worker به‌روز می‌شود.", mainMenu());
}
async function startNew(env, chatId) {
  await saveSession(env, chatId, "new_title", {});
  return send(env, chatId, "ساخت اپیزود جدید\n\nعنوان اپیزود را بفرست. فایل ابتدا با وضعیت «پیش‌نویس» ساخته می‌شود و وارد RSS نخواهد شد.\n\nبرای لغو: /cancel");
}
async function handleText(env, chatId, textValue) {
  const current = await session(env, chatId);
  if (!current) return send(env, chatId, "از منوی اصلی یک بخش را انتخاب کن.", mainMenu());
  const value = String(textValue || "").trim();
  if (!value) return send(env, chatId, "متن خالی قابل ثبت نیست. دوباره بفرست.");
  const data = current.data || {};
  if (current.state === "redirect_destination") {
    try {
      const destination = validateRedirectDestination(value, env.PUBLIC_ORIGIN || "");
      const { xml, finalUrl } = await fetchFeed(destination.toString());
      validateRedirectDestination(finalUrl, env.PUBLIC_ORIGIN || "");
      const parsed = parseFeed(xml);
      await saveSession(env, chatId, "redirect_code", { ...data, destination_url: finalUrl, destination_title: parsed.title });
      return send(env, chatId, `فید مقصد تأیید شد: ${parsed.title}\n\nمقصد: ${finalUrl}\n\nنوع انتقال را انتخاب کن. 301 فقط برای انتقال دائمی است.`, keyboard([
        [{ text: "301 دائمی", callback_data: "redirect:code:301" }, { text: "302 موقت", callback_data: "redirect:code:302" }],
        [{ text: "لغو", callback_data: "menu:advanced" }]
      ]));
    } catch (error) {
      return send(env, chatId, `آدرس مقصد تأیید نشد: ${error.message}\nآدرس دیگری بفرست یا /cancel را ارسال کن.`);
    }
  }
  if (current.state === "redirect_confirm") {
    if (value !== current.data.confirmation_phrase) return send(env, chatId, `عبارت تأیید دقیق نیست. برای فعال‌سازی باید دقیقاً این عبارت را بفرستی:\n${current.data.confirmation_phrase}\n\nبرای لغو /cancel را بفرست.`);
    try { return await activateRedirects(env, chatId, current.data); }
    catch (error) { console.error("Redirect activation failed", error); return send(env, chatId, `ریدایرکت فعال نشد: ${error.message}\nقانونی فعال نشده است. می‌توانی دوباره تلاش کنی یا /cancel بفرستی.`); }
  }
  if (current.state === "incoming_rss_url") {
    await clearSession(env, chatId);
    try { return await importIncomingBatch(env, chatId, value, 0); }
    catch (error) { console.error("Incoming RSS import failed", error); return send(env, chatId, `ورود فید انجام نشد: ${error.message}`, advancedMenu()); }
  }
  if (current.state === "edit_title" || current.state === "edit_description") {
    return updateSelected(env, chatId, value, current.state === "edit_title" ? "title" : "description");
  }
  if (current.state === "new_title") {
    await saveSession(env, chatId, "new_description", { title: value });
    return send(env, chatId, "توضیحات اپیزود را بفرست.");
  }
  if (current.state === "new_description") {
    await saveSession(env, chatId, "new_release", { ...data, description: value });
    return send(env, chatId, "نام Release در GitHub را بفرست؛ مثلاً v1.0.0");
  }
  if (current.state === "new_release") {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(value)) return send(env, chatId, "نام Release معتبر نیست. فقط حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط مجاز است.");
    await saveSession(env, chatId, "new_audio", { ...data, release_tag: value });
    return send(env, chatId, "نام دقیق فایل صوتی در همان Release را بفرست؛ مثلاً episode-01.mp3");
  }
  if (current.state === "new_audio") {
    const base = safeFileBase(value);
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(mp3|m4a|aac|ogg|opus|wav)$/i.test(value)) {
      return send(env, chatId, "نام فایل باید همراه پسوند صوتی معتبر باشد؛ مثلاً episode-01.mp3");
    }
    const slug = base.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
    if (!slug) return send(env, chatId, "از نام فایل نمی‌توان شناسه ساخت. یک نام انگلیسی ساده بفرست.");
    const metadata = {
      title: data.title, subtitle: "", description: data.description,
      release_tag: data.release_tag, audio_file: value,
      status: "draft", published_at: "", episode_number: null, season_number: null,
      episode_type: "full", explicit: false, tags: [], series: { title: "", part: null },
      people: [], image: "", transcript: { url: "", mime_type: "text/vtt", language: "fa" },
      chapters: { items: [] }, internal_notes: ""
    };
    const path = `${root(env)}/${env.PRIMARY_PODCAST_SLUG || "sample"}/episodes/${base.replace(/\.[^.]+$/, "")}.md`;
    const content = renderDocument(metadata, "\n\n## متن اپیزود\n\n");
    try {
      await githubWrite(env, path, content, "Telegram: create draft episode");
    } catch (error) {
      if (error.message === "CONFLICT") return send(env, chatId, "فایلی با این نام از قبل وجود دارد. نام فایل صوتی را تغییر بده.", mainMenu());
      throw error;
    }
    await clearSession(env, chatId);
    return send(env, chatId, `پیش‌نویس ساخته شد و در RSS منتشر نمی‌شود.\n\nفایل: ${path}\nRelease: ${data.release_tag}\nAudio: ${value}\n\nحالا فایل صوتی را در GitHub Release قرار بده و پس از آماده‌شدن اطلاعات فنی، از روند انتشار استفاده کن.`, mainMenu());
  }
  return send(env, chatId, "این مرحله شناخته نشد. از منوی اصلی شروع کن.", mainMenu());
}
export function parseEpisodeStatsCallback(data) {
  const match=String(data||"").match(/^stats:ep:(\d+):(1|7|30)$/);
  return match ? {index:Number(match[1]),days:Number(match[2])} : null;
}
async function processUpdate(update, env) {
  const message = update.message;
  const callback = update.callback_query;
  const chat = message?.chat || callback?.message?.chat;
  const user = message?.from || callback?.from;
  if (!chat || !user || chat.type !== "private") return;
  if (String(user.id) !== String(env.TELEGRAM_ADMIN_USER_ID) ||
      String(chat.id) !== String(env.TELEGRAM_ADMIN_CHAT_ID)) return;
  const chatId = chat.id;
  if (callback) {
    const data = callback.data || "";
    await answer(env, callback.id);
    if (data === "menu:home") return send(env, chatId, "مدیریت پادکست Podcast Platform", mainMenu());
    if (data === "menu:episodes") return showEpisodes(env, chatId);
    if (data === "menu:new") return startNew(env, chatId);
    if (data === "menu:stats") return showAnalyticsPage(env, chatId, "overview", 7);
    if (data === "stats:1") return showAnalyticsPage(env, chatId, "overview", 1);
    if (data === "stats:7") return showAnalyticsPage(env, chatId, "overview", 7);
    if (data === "stats:30") return showAnalyticsPage(env, chatId, "overview", 30);
    const statsPage = data.match(/^stats:(overview|trend|episodes|apps|countries|health):(1|7|30)$/);
    if (statsPage) return showAnalyticsPage(env, chatId, statsPage[1], Number(statsPage[2]));
    const episodeStats = parseEpisodeStatsCallback(data);
    if (episodeStats) return showEpisodeAnalytics(env, chatId, episodeStats.index, episodeStats.days);
    if (data === "menu:help") return send(env, chatId, "مدیریت اپیزودها از طریق همین ربات انجام می‌شود. فایل Markdown در GitHub منبع اصلی اطلاعات است؛ ویرایش مستقیم GitHub نیز معتبر است.", mainMenu());
    if (data === "menu:advanced") return showAdvanced(env, chatId);
    if (data === "redirect:menu") return showRedirectMenu(env, chatId);
    if (data === "redirect:new") return startRedirect(env, chatId);
    if (data === "redirect:history") return showRedirectHistory(env, chatId);
    if (data === "redirect:disable-all") return disableAllRedirects(env, chatId);
    if (data.startsWith("redirect:disable:")) return disableRedirect(env, chatId, data.slice("redirect:disable:".length));
    if (data === "redirect:code:301" || data === "redirect:code:302") {
      const current = await session(env, chatId);
      if (current?.state !== "redirect_code") return send(env, chatId, "مرحلهٔ ساخت ریدایرکت منقضی شده است.", advancedMenu());
      const statusCode = Number(data.slice(-3));
      const confirmationPhrase = `تأیید ریدایرکت ${statusCode}`;
      const next = { ...current.data, status_code: statusCode, confirmation_phrase: confirmationPhrase };
      await saveSession(env, chatId, "redirect_confirm", next);
      return send(env, chatId, `⚠️ بازبینی نهایی انتقال\nپادکست: ${next.title}\nمبدأها: ${next.source_paths.join(" ، ")}\nمقصد: ${next.destination_url}\nفید مقصد: ${next.destination_title}\nنوع: ${statusCode === 301 ? "دائمی (301)" : "موقت (302)"}\n\nاین اقدام روی فید عمومی اثر می‌گذارد. برای فعال‌سازی، عبارت زیر را دقیقاً ارسال کن:\n\n${confirmationPhrase}\n\nبرای لغو /cancel را بفرست.`);
    }
    if (data === "import:start") return startIncomingImport(env, chatId);
    if (data === "import:next") {
      const current = await session(env, chatId);
      if (current?.state !== "incoming_import_next") return send(env, chatId, "مرحلهٔ انتقال منقضی شده است؛ دوباره شروع کن.", advancedMenu());
      try { return await importIncomingBatch(env, chatId, current.data.url, Number(current.data.offset || 0)); }
      catch (error) { console.error("Incoming RSS import batch failed", error); return send(env, chatId, `ادامهٔ انتقال انجام نشد: ${error.message}`, advancedMenu()); }
    }
    if (data.startsWith("open:")) return openEpisode(env, chatId, data.slice(5));
    if (data === "field:title" || data === "field:description") {
      const current = await session(env, chatId);
      if (!current?.data?.path) return send(env, chatId, "ابتدا اپیزود را دوباره انتخاب کن.", mainMenu());
      await saveSession(env, chatId, data === "field:title" ? "edit_title" : "edit_description", current.data);
      return send(env, chatId, data === "field:title" ? "عنوان جدید را بفرست." : "توضیحات جدید را بفرست.");
    }
    if (data === "status:draft" || data === "status:archived") {
      return updateSelected(env, chatId, data.slice(7), "status");
    }
    return;
  }
  const textValue = message?.text || "";
  if (textValue === "/start" || textValue === "/menu") {
    await clearSession(env, chatId);
    return send(env, chatId, "مدیریت پادکست Podcast Platform\n\nمنبع اصلی اطلاعات، فایل‌های Markdown در GitHub هستند.", mainMenu());
  }
  if (textValue === "/cancel") {
    await clearSession(env, chatId);
    return send(env, chatId, "عملیات لغو شد.", mainMenu());
  }
  return handleText(env, chatId, textValue);
}
export async function handleTelegramWebhook(request, env) {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  const expected = env.TELEGRAM_WEBHOOK_SECRET;
  const received = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!expected || received !== expected) return new Response("Unauthorized", { status: 401 });
  if (!env.DB || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_USER_ID || !env.TELEGRAM_ADMIN_CHAT_ID) {
    return json({ error: "Telegram bot configuration is incomplete." }, 503);
  }
  try {
    const update = await request.json();
    await processUpdate(update, env);
    return json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error", error);
    return json({ ok: false }, 200);
  }
}
