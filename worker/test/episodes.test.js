import test from "node:test";
import assert from "node:assert/strict";
import { parseEpisode, validateEpisodeMetadata, syncPodcastRegistry } from "../src/episodes.js";

function fakeDb() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        sql,
        values: [],
        bind(...values) {
          return {
            sql, values,
            async run() { calls.push({ type: "run", sql, values }); },
            async first() { calls.push({ type: "first", sql, values }); return null; }
          };
        }
      };
    },
    async batch(statements) { calls.push({ type: "batch", statements }); }
  };
}

const show = { podcast_id: "sample", slug: "sample", title: "Podcast Platform" };
const publishedEpisode = {
  episode_id: "episode-001",
  podcast_id: "sample",
  guid: "urn:sample:episode-001",
  title: "Test episode",
  description: "Test description",
  status: "published",
  published_at: "2026-01-01T10:00:00Z",
  duration_seconds: 90,
  audio: {
    path: "/sample/audio/episode-001",
    storage_key: "release:v1/episode.mp3",
    length_bytes: 1234,
    mime_type: "audio/mpeg"
  }
};

test("registry writes keep podcast scope and preserve existing GUIDs", async () => {
  const DB = fakeDb();
  await syncPodcastRegistry(DB, {
    podcast_id: "show-two", slug: "show-two", title: "Show Two", status: "active"
  }, [{
    episode_id: "episode-001", guid: "urn:show-two:episode-001",
    status: "published", published_at: "2026-01-01T00:00:00Z"
  }]);

  assert.equal(DB.calls.length, 2);
  assert.equal(DB.calls[0].type, "first");
  assert.equal(DB.calls[1].type, "batch");
  assert.equal(DB.calls[1].statements.length, 2);
  assert.equal(DB.calls[1].statements[0].values[0], "show-two");
  assert.doesNotMatch(DB.calls[1].statements[1].sql, /guid=excluded\.guid/);
  assert.equal((DB.calls[1].statements[1].sql.match(/\?/g) || []).length, DB.calls[1].statements[1].values.length);
});

test("front matter parser reads the template's YAML metadata and leaves body separate", () => {
  const parsed = parseEpisode(`---
title: "Draft"
status: "draft"
published_at: ""
series:
  title: ""
  part:
chapters:
  items: []
---
## متن اپیزود

یادداشت داخلی
`);
  assert.equal(parsed.title, "Draft");
  assert.equal(parsed.status, "draft");
  assert.equal(parsed.published_at, "");
  assert.equal(parsed.series.part, null);
});

test("draft and archived episodes are ignored without generated technical metadata", () => {
  assert.equal(validateEpisodeMetadata({ title: "Draft", status: "draft" }, show), null);
  assert.equal(validateEpisodeMetadata({ title: "Old", status: "archived" }, show), null);
});

test("published episodes with verified audio metadata are accepted", () => {
  const result = validateEpisodeMetadata(publishedEpisode, show, Date.parse("2026-02-01T00:00:00Z"));
  assert.equal(result.episode_id, "episode-001");
  assert.equal(result.podcast_id, "sample");
});

test("scheduled episodes remain hidden until their publication time", () => {
  const scheduled = { ...publishedEpisode, status: "scheduled", published_at: "2026-03-01T09:00:00Z" };
  assert.equal(validateEpisodeMetadata(scheduled, show, Date.parse("2026-02-28T23:59:00Z")), null);
  assert.equal(validateEpisodeMetadata(scheduled, show, Date.parse("2026-03-01T09:00:00Z")).episode_id, "episode-001");
});

test("episode metadata rejects mismatched stable audio routes", () => {
  const invalid = { ...publishedEpisode, audio: { ...publishedEpisode.audio, path: "/sample/audio/wrong-id" } };
  assert.throws(() => validateEpisodeMetadata(invalid, show), /Invalid stable audio path/);
});

test("chapter timestamps must start at zero and remain within audio duration", () => {
  const valid = {
    ...publishedEpisode,
    chapters: { items: [
      { title: "Intro", start_seconds: 0 },
      { title: "Next", start_seconds: 30, end_seconds: 60 }
    ] }
  };
  assert.equal(validateEpisodeMetadata(valid, show).chapters.items.length, 2);
  const invalid = { ...valid, chapters: { items: [{ title: "Not zero", start_seconds: 5 }] } };
  assert.throws(() => validateEpisodeMetadata(invalid, show), /first chapter must start at zero/);
});


test("loadEpisodes skips malformed metadata and keeps valid published episodes", async () => {
  const originalFetch = globalThis.fetch;
  const invalid = { ...publishedEpisode, episode_id: "broken", audio: { ...publishedEpisode.audio, path: "/sample/audio/wrong" } };
  try {
    globalThis.fetch = async () => Response.json({
      version: 1,
      podcast_slug: "sample",
      episodes: [
        { file: "valid.md", metadata: publishedEpisode },
        { file: "duplicate.md", metadata: { ...publishedEpisode, title: "Duplicate episode document" } },
        { file: "broken.md", metadata: invalid }
      ]
    });
    const { loadEpisodes } = await import("../src/episodes.js");
    const loaded = await loadEpisodes({
      GITHUB_OWNER: "example", GITHUB_REPO: "podcasts", GITHUB_TOKEN: "read-token"
    }, show);
    assert.deepEqual(loaded.map(item => item.episode_id), ["episode-001"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("front matter parser accepts UTF-8 BOM and Windows CRLF files", () => {
  const parsed = parseEpisode("\uFEFF---\r\ntitle: Windows file\r\nstatus: draft\r\n---\r\nBody");
  assert.equal(parsed.title, "Windows file");
  assert.equal(parsed.status, "draft");
});
