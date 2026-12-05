import { parse } from "yaml";
import { getPodcastEpisodes } from "./github.js";

const EPISODE_STATUSES = new Set(["draft", "scheduled", "published", "archived"]);
const EPISODE_TYPES = new Set(["full", "trailer", "bonus"]);
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;

export function parseEpisode(source) {
  if (typeof source === "string") {
    if (source.charCodeAt(0) === 0xFEFF) source = source.slice(1);
    source = source.replace(/\r\n?/g, "\n");
  }
  if (typeof source !== "string" || !source.startsWith("---\n")) {
    throw new Error("Episode file is missing YAML front matter.");
  }
  const end = source.indexOf("\n---", 4);
  if (end < 0) throw new Error("Episode front matter is not closed.");
  const data = parse(source.slice(4, end), {
    schema: "core",
    uniqueKeys: true,
    stringKeys: true
  });
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Episode metadata must be a YAML mapping.");
  }
  return data;
}

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function validateChapters(ep, id) {
  const chapters = ep.chapters?.items;
  if (chapters === undefined) return;
  if (!Array.isArray(chapters)) throw new Error(`Invalid chapters.items for episode ${id}`);
  let previous = -1;
  for (let index = 0; index < chapters.length; index++) {
    const chapter = chapters[index];
    const start = Number(chapter?.start_seconds);
    if (!chapter || typeof chapter !== "object" || !Number.isFinite(start) || start < 0 ||
        !String(chapter.title || "").trim()) {
      throw new Error(`Invalid chapter ${index + 1} for episode ${id}`);
    }
    if (start <= previous || start >= ep.duration_seconds) {
      throw new Error(`Chapter timestamps are invalid for episode ${id}`);
    }
    if (index === 0 && start !== 0) {
      throw new Error(`The first chapter must start at zero for episode ${id}`);
    }
    if (chapter.end_seconds !== undefined) {
      const end = Number(chapter.end_seconds);
      if (!Number.isFinite(end) || end <= start || end > ep.duration_seconds) {
        throw new Error(`Invalid chapter end time for episode ${id}`);
      }
    }
    previous = start;
  }
}

export function validateEpisodeMetadata(ep, show, now = Date.now()) {
  if (!EPISODE_STATUSES.has(ep.status)) {
    throw new Error(`Invalid status in episode ${ep.episode_id || "(unknown)"}; expected draft, scheduled, published or archived.`);
  }
  // Drafts and archived episodes are intentionally ignored by the public feed.
  // They may not have generated IDs or verified audio metadata yet.
  if (ep.status === "draft" || ep.status === "archived") return null;

  const id = String(ep.episode_id || "");
  if (!ID_PATTERN.test(id)) throw new Error(`Invalid episode_id: ${id}`);
  if (ep.podcast_id && ep.podcast_id !== show.podcast_id) {
    throw new Error(`Podcast ID mismatch in episode ${id}`);
  }
  if (!EPISODE_TYPES.has(ep.episode_type || "full")) {
    throw new Error(`Invalid episode_type in episode ${id}`);
  }
  if (typeof ep.title !== "string" || !ep.title.trim() ||
      typeof ep.description !== "string" || !ep.description.trim() ||
      typeof ep.guid !== "string" || !ep.guid.trim() ||
      !ep.audio || typeof ep.audio !== "object") {
    throw new Error(`Episode ${id} is missing required metadata.`);
  }
  const expectedAudioPath = `/${show.slug}/audio/${id}`;
  if (ep.audio.path !== expectedAudioPath) {
    throw new Error(`Invalid stable audio path for ${id}; expected ${expectedAudioPath}`);
  }
  if (typeof ep.audio.storage_key !== "string" ||
      !/^release:[^/]+\/.+$/.test(ep.audio.storage_key)) {
    throw new Error(`Invalid audio storage key for episode ${id}`);
  }
  if (!positiveInteger(ep.duration_seconds)) throw new Error(`Invalid duration for ${id}`);
  if (!positiveInteger(ep.audio.length_bytes)) throw new Error(`Invalid audio length for ${id}`);
  if (ep.audio.mime_type !== undefined &&
      (typeof ep.audio.mime_type !== "string" || !ep.audio.mime_type.startsWith("audio/"))) {
    throw new Error(`Invalid audio MIME type for episode ${id}`);
  }
  if (ep.explicit !== undefined && typeof ep.explicit !== "boolean") {
    throw new Error(`Invalid explicit flag for episode ${id}`);
  }
  if (ep.episode_number !== undefined && ep.episode_number !== null && !positiveInteger(ep.episode_number)) {
    throw new Error(`Invalid episode_number for episode ${id}`);
  }
  if (ep.season_number !== undefined && ep.season_number !== null && !positiveInteger(ep.season_number)) {
    throw new Error(`Invalid season_number for episode ${id}`);
  }
  if (ep.tags !== undefined && (!Array.isArray(ep.tags) || ep.tags.some(tag => typeof tag !== "string"))) {
    throw new Error(`Invalid tags for episode ${id}`);
  }
  if (ep.people !== undefined && (!Array.isArray(ep.people) ||
      ep.people.some(person => !person || typeof person.name !== "string" || !person.name.trim()))) {
    throw new Error(`Invalid people list for episode ${id}`);
  }

  const publishedAt = Date.parse(ep.published_at || "");
  if (!Number.isFinite(publishedAt)) {
    throw new Error(`Invalid published_at for episode ${id}`);
  }
  if (publishedAt > now) return null;

  validateChapters(ep, id);
  return { ...ep, podcast_id: show.podcast_id };
}

export async function loadEpisodes(env, show) {
  const sources = await getPodcastEpisodes(env, show.slug);
  const now = Date.now();
  const valid = [];
  const seenIds = new Set();
  const seenGuids = new Set();
  for (const source of sources) {
    try {
      const ep = source && typeof source === "object" && source.metadata
        ? source.metadata
        : source && typeof source === "object" && source.source
          ? parseEpisode(source.source)
          : parseEpisode(source);
      const normalized = validateEpisodeMetadata(ep, show, now);
      if (!normalized) continue;
      if (seenIds.has(normalized.episode_id)) throw new Error("Duplicate episode_id: " + normalized.episode_id);
      if (seenGuids.has(normalized.guid)) throw new Error("Duplicate episode GUID: " + normalized.guid);
      seenIds.add(normalized.episode_id);
      seenGuids.add(normalized.guid);
      valid.push(normalized);
    } catch (error) {
      console.warn("Skipping invalid podcast episode", {
        podcast: show.slug,
        file: source?.file || "unknown",
        episode_id: source?.metadata?.episode_id || "unknown",
        reason: String(error?.message || error).slice(0, 300)
      });
    }
  }
  return valid.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}
export async function syncPodcastRegistry(db, show, episodes) {
  if (!db) return;
  const source = JSON.stringify({
    podcast_id: show.podcast_id, slug: show.slug, title: show.title, status: show.status || "active",
    episodes: episodes.map(ep => [ep.episode_id, ep.guid, ep.status, ep.published_at])
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const existing = await db.prepare("SELECT metadata_hash FROM podcasts WHERE podcast_id=?")
    .bind(show.podcast_id).first();
  if (existing?.metadata_hash === hash) return;

  const statements = [db.prepare(`INSERT INTO podcasts (podcast_id,slug,title,status,metadata_hash) VALUES (?,?,?,?,?)
    ON CONFLICT(podcast_id) DO UPDATE SET slug=excluded.slug,title=excluded.title,status=excluded.status,
    metadata_hash=excluded.metadata_hash,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(show.podcast_id, show.slug, show.title, show.status || "active", hash)];

  // A JSON array uses only two bindings per statement, so large catalogs do not
  // exhaust SQLite's per-query parameter limit.
  const records = episodes.map(ep => ({
    episode_id: ep.episode_id, guid: ep.guid, status: ep.status, published_at: ep.published_at
  }));
  for (let offset = 0; offset < records.length; offset += 1000) {
    const chunk = records.slice(offset, offset + 1000);
    statements.push(db.prepare(`INSERT INTO episodes (podcast_id,episode_id,guid,status,published_at)
      SELECT ?,json_extract(value,'$.episode_id'),json_extract(value,'$.guid'),
        json_extract(value,'$.status'),json_extract(value,'$.published_at')
      FROM json_each(?) WHERE true
      ON CONFLICT(podcast_id,episode_id) DO UPDATE SET
        status=excluded.status,published_at=excluded.published_at,
        updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
      .bind(show.podcast_id, JSON.stringify(chunk)));
  }
  await db.batch(statements);
}

export async function ensurePodcastRegistered(db, show) {
  if (!db) return;
  const existing = await db.prepare("SELECT 1 AS found FROM podcasts WHERE podcast_id=?")
    .bind(show.podcast_id).first();
  if (existing) return;
  await db.prepare(`INSERT INTO podcasts (podcast_id,slug,title,status) VALUES (?,?,?,?)
    ON CONFLICT(podcast_id) DO NOTHING`)
    .bind(show.podcast_id, show.slug, show.title, show.status || "active").run();
}

export async function ensurePodcastEpisodeRegistered(db, show, ep) {
  if (!db) return;
  const existing = await db.prepare("SELECT 1 AS found FROM episodes WHERE podcast_id=? AND episode_id=?")
    .bind(show.podcast_id, ep.episode_id).first();
  if (existing) return;
  await db.batch([
    db.prepare(`INSERT INTO podcasts (podcast_id,slug,title,status) VALUES (?,?,?,?)
      ON CONFLICT(podcast_id) DO UPDATE SET slug=excluded.slug,title=excluded.title,status=excluded.status`)
      .bind(show.podcast_id, show.slug, show.title, show.status || "active"),
    db.prepare(`INSERT INTO episodes (podcast_id,episode_id,guid,status,published_at)
      VALUES (?,?,?,?,?) ON CONFLICT(podcast_id,episode_id) DO NOTHING`)
      .bind(show.podcast_id, ep.episode_id, ep.guid, ep.status, ep.published_at)
  ]);
}
