import test from "node:test";
import assert from "node:assert/strict";
import { routeFor } from "../src/index.js";

const env = { PRIMARY_PODCAST_SLUG: "Podcast Platform" };

test("namespaced feed, audio and episode routes resolve to the requested podcast", () => {
  assert.deepEqual(routeFor("/show-two/feed.xml", env), { slug: "show-two", type: "feed" });
  assert.deepEqual(routeFor("/show-two/audio/episode-001", env), { slug: "show-two", type: "audio", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/show-two/e/episode-001", env), { slug: "show-two", type: "episode", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/show-two/chapters/episode-001.json", env), { slug: "show-two", type: "chapters", episodeId: "episode-001" });
});

test("legacy routes remain aliases for the primary podcast", () => {
  assert.deepEqual(routeFor("/feed.xml", env), { slug: "Podcast Platform", type: "feed" });
  assert.deepEqual(routeFor("/audio/episode-001", env), { slug: "Podcast Platform", type: "audio", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/e/episode-001", env), { slug: "Podcast Platform", type: "episode", episodeId: "episode-001" });
});

test("unknown and malformed paths do not resolve", () => {
  assert.equal(routeFor("/Show Two/feed.xml", env), null);
  assert.equal(routeFor("/show-two/audio/", env), null);
  assert.equal(routeFor("/not-a-route", env), null);
});
