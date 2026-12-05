import { getPodcastConfig } from "./github.js";
import { loadEpisodes } from "./episodes.js";
import { serveAudio } from "./audio.js";
import { isPublicOriginConfigured } from "./config.js";

async function record(env, podcastId, type, target, status, details) {
  await env.DB.prepare(`INSERT INTO system_checks(podcast_id,check_type,target,status,details)
    VALUES(?,?,?,?,?)`).bind(podcastId || null, type, target, status, String(details || "").slice(0, 500)).run();
}

export async function runScheduledChecks(env) {
  if (!env.DB) return { ok: false, reason: "database_binding_missing" };
  const slug = env.PRIMARY_PODCAST_SLUG || "sample";
  const origin = String(env.PUBLIC_ORIGIN || "").replace(/\/$/, "");
  let podcastId = null;
  try {
    await env.DB.prepare("SELECT 1 AS ok").first();
    const row = await env.DB.prepare("SELECT podcast_id FROM podcasts WHERE slug=? LIMIT 1").bind(slug).first();
    podcastId = row?.podcast_id || null;
    await record(env, podcastId, "database", "D1", "ok", "Database query succeeded.");
  } catch (error) {
    console.error("Scheduled database check failed", error);
    return { ok: false, reason: "database_check_failed" };
  }

  if (!isPublicOriginConfigured(env.PUBLIC_ORIGIN)) {
    await record(env, podcastId, "rss", "PUBLIC_ORIGIN", "error", "PUBLIC_ORIGIN is not configured or still contains a placeholder.");
    return { ok: false, reason: "public_origin_missing" };
  }

  try {
    const response = await fetch(`${origin}/${slug}/feed.xml`, {
      headers: { "User-Agent": "Podcast Platform-Health-Check/1.0", Accept: "application/rss+xml" },
      signal: AbortSignal.timeout(15000)
    });
    const body = response.ok ? await response.text() : "";
    const valid = response.ok && /<rss\b|<feed\b/i.test(body);
    await record(env, podcastId, "rss", `${origin}/${slug}/feed.xml`, valid ? "ok" : "error",
      valid ? `HTTP ${response.status}; feed document detected.` : `Feed check failed with HTTP ${response.status}.`);
    if (!podcastId) {
      const registered = await env.DB.prepare("SELECT podcast_id FROM podcasts WHERE slug=? LIMIT 1").bind(slug).first();
      podcastId = registered?.podcast_id || null;
    }
  } catch (error) {
    await record(env, podcastId, "rss", `${origin}/${slug}/feed.xml`, "error", error.message);
  }

  try {
    const show = await getPodcastConfig(env, slug);
    const episodes = await loadEpisodes(env, show);
    const episode = episodes[0];
    if (!episode) {
      await record(env, podcastId, "audio", "latest published episode", "warning", "No published episode is available for an audio-origin check.");
    } else {
      const request = new Request(new URL(episode.audio.path, origin), {
        method: "HEAD",
        headers: { "User-Agent": "Podcast Platform-Health-Check/1.0" }
      });
      const response = await serveAudio(request, env, episode);
      const valid = response.ok && Number(response.headers.get("content-length") || 0) > 0;
      await record(env, podcastId, "audio", episode.episode_id, valid ? "ok" : "error",
        valid ? `HEAD returned HTTP ${response.status}; audio length is available.` : `Audio HEAD check failed with HTTP ${response.status}.`);
    }
  } catch (error) {
    await record(env, podcastId, "audio", "latest published episode", "error", error.message);
  }
  return { ok: true };
}
