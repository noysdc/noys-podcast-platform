import { parse } from "yaml";
import { getPodcastEpisodes } from "./github.js";

const EPISODE_STATUSES = new Set(["draft", "scheduled", "published", "archived"]);
const EPISODE_TYPES = new Set(["full", "trailer", "bonus"]);
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;

export function parseEpisode(source) {
  if (typeof source === "string") source = (source.charCodeAt(0) === 0xFEFF ? source.slice(1) : source).replace(/\r\n?/g, "\n");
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
  const accepted = [];
  const seenIds = new Set();
  const seenGuids = new Set();
  for (const source of sources) {
    try {
      const ep = validateEpisodeMetadata(parseEpisode(source), show, now);
      if (!ep) continue;
      if (seenIds.has(ep.episode_id)) throw new Error("Duplicate episode_id: " + ep.episode_id);
      if (seenGuids.has(ep.guid)) throw new Error("Duplicate episode GUID: " + ep.guid);
      seenIds.add(ep.episode_id);
      seenGuids.add(ep.guid);
      accepted.push(ep);
    } catch (error) {
      console.error("Skipping invalid episode document", error);
    }
  }
  return accepted.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}

export async function syncPodcastRegistry(db, show, episodes) {
  if (!db) return;
  await db.prepare(`INSERT INTO podcasts (podcast_id,slug,title,status) VALUES (?,?,?,?)
    ON CONFLICT(podcast_id) DO UPDATE SET slug=excluded.slug,title=excluded.title,status=excluded.status,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(show.podcast_id, show.slug, show.title, show.status || "active").run();
  for (const ep of episodes) {
    await db.prepare(`INSERT INTO episodes (podcast_id,episode_id,guid,status,published_at)
      VALUES (?,?,?,?,?) ON CONFLICT(podcast_id,episode_id) DO UPDATE SET
      status=excluded.status,published_at=excluded.published_at,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
      .bind(show.podcast_id, ep.episode_id, ep.guid, ep.status, ep.published_at).run();
  }
}

export async function ensurePodcastEpisodeRegistered(db, show, ep) {
  if (!db) return;
  await db.prepare(`INSERT INTO podcasts (podcast_id,slug,title,status) VALUES (?,?,?,?)
    ON CONFLICT(podcast_id) DO UPDATE SET slug=excluded.slug,title=excluded.title,status=excluded.status,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(show.podcast_id, show.slug, show.title, show.status || "active").run();
  await db.prepare(`INSERT INTO episodes (podcast_id,episode_id,guid,status,published_at)
    VALUES (?,?,?,?,?) ON CONFLICT(podcast_id,episode_id) DO UPDATE SET status=excluded.status,published_at=excluded.published_at,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(show.podcast_id, ep.episode_id, ep.guid, ep.status, ep.published_at).run();
}
