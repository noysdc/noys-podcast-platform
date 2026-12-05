import test from "node:test";
import assert from "node:assert/strict";
import { buildRss } from "../src/rss.js";

const episode = {
  episode_id: "episode-001",
  guid: "urn:test:show-a:episode-001",
  title: "Test episode",
  description: "Test description",
  published_at: "2026-01-01T10:00:00Z",
  duration_seconds: 90,
  audio: { path: "/show-a/audio/episode-001", length_bytes: 1234, mime_type: "audio/mpeg" }
};

test("RSS episode links and enclosures stay within their podcast namespace", () => {
  const xml = buildRss({
    slug: "show-a", title: "Show A", description: "A test show",
    website_url: "https://example.com/show-a",
    feed_url: "https://example.com/show-a/feed.xml"
  }, [episode], "https://example.com");
  assert.match(xml, /<link>https:\/\/example\.com\/show-a\/e\/episode-001<\/link>/);
  assert.match(xml, /enclosure url="https:\/\/example\.com\/show-a\/audio\/episode-001"/);
  assert.match(xml, /<atom:link href="https:\/\/example\.com\/show-a\/feed\.xml"/);
  assert.doesNotMatch(xml, /https:\/\/example\.com\/e\/episode-001/);
});

test("RSS self link fallback includes the podcast slug", () => {
  const xml = buildRss({
    slug: "show-b", title: "Show B", description: "Another test show",
    website_url: "https://example.com/show-b"
  }, [], "https://example.com");
  assert.match(xml, /<atom:link href="https:\/\/example\.com\/show-b\/feed\.xml"/);
});

test("RSS exposes episode tags and Podcasting 2.0 chapters", () => {
  const chaptered = {
    ...episode,
    tags: ["مستند", "تحقیق"],
    chapters: {
      url: "https://example.com/show-a/chapters/episode-001.json",
      mime_type: "application/json+chapters"
    }
  };
  const xml = buildRss({
    slug: "show-a", title: "Show A", subtitle: "Show subtitle",
    description: "A test show", keywords: ["documentary", "investigation"],
    itunes_type: "episodic", website_url: "https://example.com/show-a"
  }, [chaptered], "https://example.com");
  assert.match(xml, /<podcast:chapters url="https:\/\/example\.com\/show-a\/chapters\/episode-001\.json" type="application\/json\+chapters"\/>/);
  assert.match(xml, /<itunes:keywords>مستند,تحقیق<\/itunes:keywords>/);
  assert.match(xml, /<itunes:subtitle>Show subtitle<\/itunes:subtitle>/);
});
