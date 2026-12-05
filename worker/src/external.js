import { XMLParser } from "fast-xml-parser";

const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,
  trimValues: true
});

function asArray(value) { return value == null ? [] : Array.isArray(value) ? value : [value]; }
function valueText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (typeof value === "object") return String(value["#text"] ?? "").trim();
  return "";
}
function firstText(...values) {
  for (const value of values) {
    const text = valueText(value);
    if (text) return text;
  }
  return "";
}
function atomLink(value, rel) {
  return asArray(value).find(item => !rel || item?.["@_rel"] === rel)?.["@_href"] || "";
}
function durationSeconds(value) {
  const raw = valueText(value);
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw);
  const parts = raw.split(":").map(Number);
  if (parts.some(x => !Number.isFinite(x))) return null;
  return parts.reduce((total, part) => total * 60 + part, 0);
}
function safeDate(value) {
  const time = Date.parse(valueText(value));
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}
function safeEpisodeGuid(item, link, title, publishedAt) {
  return firstText(item.guid, item.id, link, title && publishedAt ? title + "|" + publishedAt : "");
}
async function stableEpisodeKey(guid) {
  const bytes = new TextEncoder().encode(guid);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export function parseFeed(xml) {
  let parsed;
  try { parsed = parser.parse(xml); } catch { throw new Error("RSS_XML_INVALID"); }
  const channel = parsed?.rss?.channel || parsed?.rdf?.channel || null;
  const atom = parsed?.feed || null;
  if (!channel && !atom) throw new Error("RSS_FORMAT_UNSUPPORTED");
  const title = firstText(channel?.title, atom?.title);
  if (!title) throw new Error("RSS_TITLE_MISSING");
  const image = firstText(
    channel?.["itunes:image"]?.["@_href"],
    channel?.image?.url,
    atomLink(atom?.link, "logo"),
    atomLink(atom?.link, "icon")
  );
  const description = firstText(channel?.description, channel?.["itunes:summary"], atom?.subtitle, atom?.description);
  const siteUrl = firstText(channel?.link, atomLink(atom?.link, "alternate"));
  const items = channel ? asArray(channel.item) : asArray(atom.entry);
  const episodes = items.map(item => {
    const link = firstText(item.link?.["@_href"], item.link, atomLink(item.link, "alternate"));
    const itemTitle = firstText(item.title, "Untitled episode");
    const publishedAt = safeDate(firstText(item.pubDate, item["dc:date"], item.published, item.updated));
    const guid = safeEpisodeGuid(item, link, itemTitle, publishedAt) || itemTitle;
    const enclosure = item.enclosure || asArray(item.link).find(x => x?.["@_rel"] === "enclosure") || {};
    const enclosureUrl = firstText(enclosure["@_url"], enclosure["@_href"]);
    return {
      guid,
      episode_key: null,
      title: itemTitle.slice(0, 500),
      description: firstText(item["content:encoded"], item.description, item.summary, item.content).slice(0, 20000),
      link_url: link,
      enclosure_url: enclosureUrl,
      published_at: publishedAt,
      duration_seconds: durationSeconds(item["itunes:duration"]),
      metadata_json: JSON.stringify({ author: firstText(item["itunes:author"], item.author), season: firstText(item["itunes:season"]), episode: firstText(item["itunes:episode"]) })
    };
  });
  return {
    title: title.slice(0, 300),
    description: description.slice(0, 20000),
    image_url: image,
    site_url: siteUrl,
    language: firstText(channel?.language, atom?.language),
    author: firstText(channel?.["itunes:author"], channel?.managingEditor, atom?.author?.name),
    episodes
  };
}

export function validatePublicFeedUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error("RSS_URL_INVALID"); }
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") throw new Error("RSS_URL_NOT_ALLOWED");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host || !host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid") ||
      host === "metadata.google.internal" || host.endsWith(".nip.io") || host.endsWith(".sslip.io") ||
      /^\d+(?:\.\d+){0,3}$/.test(host) || host.includes(":")) {
    throw new Error("RSS_HOST_NOT_ALLOWED");
  }
  url.hash = "";
  return url;
}
export async function fetchFeed(rawUrl) {
  let url = validatePublicFeedUrl(rawUrl);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    const response = await fetch(url.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: { "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.1", "User-Agent": "Podcast Platform-External-RSS/1.0" }
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || redirects === MAX_REDIRECTS) throw new Error("RSS_TOO_MANY_REDIRECTS");
      url = validatePublicFeedUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) throw new Error("RSS_FETCH_HTTP_" + response.status);
    const length = Number(response.headers.get("content-length") || 0);
    if (length > MAX_FEED_BYTES) throw new Error("RSS_TOO_LARGE");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("RSS_EMPTY_BODY");
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_FEED_BYTES) {
          await reader.cancel();
          throw new Error("RSS_TOO_LARGE");
        }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { xml: new TextDecoder("utf-8", { fatal: false }).decode(bytes), finalUrl: url.toString() };
  }
  throw new Error("RSS_TOO_MANY_REDIRECTS");
}

export async function ingestExternalRss(db, rawUrl) {
  const { xml, finalUrl } = await fetchFeed(rawUrl);
  const feed = parseFeed(xml);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO external_podcasts
    (external_podcast_id,title,rss_url,provider_key,status,auth_status,metadata_json,last_rss_sync_at,updated_at)
    VALUES (?,?,?,'unknown','rss_only','not_required',?,?,?)
    ON CONFLICT(rss_url) DO UPDATE SET title=excluded.title,metadata_json=excluded.metadata_json,
      last_rss_sync_at=excluded.last_rss_sync_at,last_sync_error=NULL,updated_at=excluded.updated_at`)
    .bind(id, feed.title, rawUrl, JSON.stringify({ ...feed, episodes: undefined, final_rss_url: finalUrl }), now, now).run();
  const podcast = await db.prepare("SELECT external_podcast_id FROM external_podcasts WHERE rss_url=?").bind(rawUrl).first();
  const podcastId = podcast.external_podcast_id;
  const syncId = crypto.randomUUID();
  await db.prepare(`INSERT INTO external_sync_runs
    (sync_run_id,external_podcast_id,sync_type,status,started_at,records_processed,details_json)
    VALUES (?,?,'rss_metadata','running',?,0,'{}')`).bind(syncId, podcastId, now).run();
  let saved = 0;
  try {
    const records = [];
    for (const episode of feed.episodes) {
      episode.episode_key = await stableEpisodeKey(episode.guid);
      records.push({
        external_episode_id: crypto.randomUUID(),
        episode_key: episode.episode_key,
        guid: episode.guid,
        title: episode.title,
        description: episode.description,
        link_url: episode.link_url,
        enclosure_url: episode.enclosure_url,
        published_at: episode.published_at,
        duration_seconds: episode.duration_seconds,
        metadata_json: episode.metadata_json,
        last_seen_at: now
      });
    }

    // One JSON payload per statement keeps each statement under D1's bound-parameter
    // and row-size limits. db.batch counts as one D1 query for the Worker invocation.
    const statements = [];
    for (let offset = 0; offset < records.length; offset += 250) {
      const chunk = records.slice(offset, offset + 250);
      statements.push(db.prepare(`INSERT INTO external_episodes
        (external_episode_id,external_podcast_id,episode_key,guid,title,description,link_url,enclosure_url,published_at,duration_seconds,metadata_json,last_seen_at)
        SELECT json_extract(value,'$.external_episode_id'),?,json_extract(value,'$.episode_key'),
          json_extract(value,'$.guid'),json_extract(value,'$.title'),json_extract(value,'$.description'),
          json_extract(value,'$.link_url'),json_extract(value,'$.enclosure_url'),json_extract(value,'$.published_at'),
          json_extract(value,'$.duration_seconds'),json_extract(value,'$.metadata_json'),json_extract(value,'$.last_seen_at')
        FROM json_each(?) WHERE true
        ON CONFLICT(external_podcast_id,guid) DO UPDATE SET
          episode_key=excluded.episode_key,title=excluded.title,description=excluded.description,
          link_url=excluded.link_url,enclosure_url=excluded.enclosure_url,published_at=excluded.published_at,
          duration_seconds=excluded.duration_seconds,metadata_json=excluded.metadata_json,last_seen_at=excluded.last_seen_at`)
        .bind(podcastId, JSON.stringify(chunk)));
    }
    statements.push(db.prepare(`UPDATE external_sync_runs SET status='success',finished_at=?,records_processed=?,details_json=?
      WHERE sync_run_id=?`).bind(new Date().toISOString(), records.length, JSON.stringify({ final_rss_url: finalUrl }), syncId));
    statements.push(db.prepare(`UPDATE external_podcasts SET last_rss_sync_at=?,last_sync_error=NULL,updated_at=? WHERE external_podcast_id=?`)
      .bind(new Date().toISOString(), new Date().toISOString(), podcastId));
    if (statements.length) await db.batch(statements);
    saved = records.length;
    return { external_podcast_id: podcastId, title: feed.title, episodes_seen: feed.episodes.length, episodes_saved: saved, status: "rss_only" };
  } catch (error) {
    await db.prepare(`UPDATE external_sync_runs SET status='failed',finished_at=?,records_processed=?,error_message=?
      WHERE sync_run_id=?`).bind(new Date().toISOString(), saved, String(error.message).slice(0, 500), syncId).run();
    await db.prepare("UPDATE external_podcasts SET last_sync_error=?,updated_at=? WHERE external_podcast_id=?")
      .bind(String(error.message).slice(0, 500), new Date().toISOString(), podcastId).run();
    throw error;
  }
}

async function authorized(request, env) {
  const expected = env.EXTERNAL_ADMIN_TOKEN || "";
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (new TextEncoder().encode(expected).byteLength < 32) return false;
  const encoder = new TextEncoder();
  const expectedHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(expected)));
  const suppliedHash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(supplied)));
  let diff = 0;
  for (let i = 0; i < expectedHash.length; i++) diff |= expectedHash[i] ^ suppliedHash[i];
  return diff === 0;
}

export async function handleExternalPodcastAdmin(request, env) {
  if (!(await authorized(request, env))) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (!env.DB) return new Response(JSON.stringify({ error: "Database unavailable" }), { status: 503, headers: { "content-type": "application/json" } });
  if (request.method === "GET") {
    const result = await env.DB.prepare(`SELECT external_podcast_id,title,rss_url,provider_key,status,auth_status,last_rss_sync_at,last_analytics_sync_at,last_sync_error,created_at
      FROM external_podcasts ORDER BY created_at DESC LIMIT 100`).all();
    return new Response(JSON.stringify({ podcasts: result.results || [] }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST" } });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) return new Response(JSON.stringify({ error: "Request body too large" }), { status: 413, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) return new Response(JSON.stringify({ error: "Request body too large" }), { status: 413, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    body = JSON.parse(raw);
  } catch { return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers: { "content-type": "application/json" } }); }
  if (typeof body?.rss_url !== "string" || body.rss_url.length > 2048) return new Response(JSON.stringify({ error: "rss_url is required" }), { status: 400, headers: { "content-type": "application/json" } });
  try {
    const result = await ingestExternalRss(env.DB, body.rss_url);
    return new Response(JSON.stringify(result, null, 2), { status: 201, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  } catch (error) {
    const clientError = /^(RSS_URL_|RSS_HOST_|RSS_FORMAT_|RSS_XML_|RSS_TITLE_|RSS_TOO_|RSS_EMPTY)/.test(error.message);
    return new Response(JSON.stringify({ error: clientError ? error.message : "RSS_IMPORT_FAILED" }), { status: clientError ? 400 : 502, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
}
