import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed, validatePublicFeedUrl, handleExternalPodcastAdmin } from "../src/external.js";

test("RSS 2.0 metadata and episodes are normalized", () => {
  const feed = parseFeed(`<?xml version="1.0"?><rss version="2.0"><channel>
    <title>External Show</title><description>A test show</description><link>https://show.example</link>
    <itunes:image href="https://show.example/cover.jpg"/>
    <item><title>Episode One</title><guid>urn:episode:1</guid><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate>
    <enclosure url="https://cdn.example/one.mp3" type="audio/mpeg"/><itunes:duration>12:34</itunes:duration>
    <description>Episode description</description></item>
  </channel></rss>`);
  assert.equal(feed.title, "External Show");
  assert.equal(feed.image_url, "https://show.example/cover.jpg");
  assert.equal(feed.episodes.length, 1);
  assert.equal(feed.episodes[0].guid, "urn:episode:1");
  assert.equal(feed.episodes[0].duration_seconds, 754);
  assert.equal(feed.episodes[0].enclosure_url, "https://cdn.example/one.mp3");
});

test("Atom feeds are accepted", () => {
  const feed = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom Show</title>
    <link rel="alternate" href="https://atom.example"/><entry><id>urn:atom:1</id><title>Atom Episode</title>
    <updated>2026-12-04T10:00:00Z</updated><link rel="enclosure" href="https://cdn.example/a.mp3"/></entry></feed>`);
  assert.equal(feed.title, "Atom Show");
  assert.equal(feed.episodes[0].guid, "urn:atom:1");
  assert.equal(feed.episodes[0].enclosure_url, "https://cdn.example/a.mp3");
});

test("RSS URL validation requires public HTTPS hostnames", () => {
  assert.equal(validatePublicFeedUrl("https://feeds.example.org/show.xml").hostname, "feeds.example.org");
  for (const url of [
    "http://feeds.example.org/show.xml",
    "https://127.0.0.1/feed.xml",
    "https://2130706433/feed.xml",
    "https://0x7f000001/feed.xml",
    "https://0177.0.0.1/feed.xml",
    "https://[::1]/feed.xml",
    "https://[::ffff:127.0.0.1]/feed.xml",
    "https://localhost/feed.xml",
    "https://localhost./feed.xml",
    "https://intranet/feed.xml",
    "https://metadata/feed.xml",
    "https://127.0.0.1.nip.io/feed.xml",
    "https://127.0.0.1.sslip.io/feed.xml",
    "https://metadata.google.internal/feed.xml",
    "https://user:pass@feeds.example.org/feed.xml",
    "https://feeds.example.org:8443/feed.xml"
  ]) assert.throws(() => validatePublicFeedUrl(url));
});

test("unsupported XML documents are rejected", () => {
  assert.throws(() => parseFeed("<html><title>Not a feed</title></html>"), /RSS_FORMAT_UNSUPPORTED/);
});


test("RSS parser does not impose an episode-count ceiling", () => {
  const items = Array.from({ length: 5005 }, (_, index) =>
    `<item><title>Episode ${index}</title><guid>urn:episode:${index}</guid><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><enclosure url="https://cdn.example/${index}.mp3" type="audio/mpeg"/></item>`
  ).join("");
  const feed = parseFeed(`<rss version="2.0"><channel><title>Large feed</title><description>Test</description>${items}</channel></rss>`);
  assert.equal(feed.episodes.length, 5005);
});

test("external RSS import writes episode rows through a small number of D1 batch statements", async () => {
  const originalFetch = globalThis.fetch;
  const xml = `<rss version="2.0"><channel><title>Batch Show</title><description>Test</description>${Array.from({ length: 251 }, (_, index) =>
    `<item><title>Episode ${index}</title><guid>urn:batch:${index}</guid><enclosure url="https://cdn.example/${index}.mp3" type="audio/mpeg"/></item>`
  ).join("")}</channel></rss>`;
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            sql, values,
            async run() { calls.push({ type: "run", sql, values }); },
            async first() { return { external_podcast_id: "external-show-id" }; }
          };
        }
      };
    },
    async batch(statements) { calls.push({ type: "batch", statements }); }
  };
  try {
    globalThis.fetch = async () => new Response(xml, { status: 200, headers: { "content-type": "application/rss+xml" } });
    const { ingestExternalRss } = await import("../src/external.js");
    const result = await ingestExternalRss(db, "https://feeds.example.org/show.xml");
    assert.equal(result.episodes_saved, 251);
    const batch = calls.find(call => call.type === "batch");
    assert.ok(batch);
    assert.equal(batch.statements.length, 4);
    assert.match(batch.statements[0].sql, /json_each/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("external RSS admin route verifies the configured bearer token", async () => {
  const env = {
    EXTERNAL_ADMIN_TOKEN: "a-long-random-admin-token-with-32-bytes-minimum",
    DB: {
      prepare() {
        return { async all() { return { results: [] }; } };
      }
    }
  };
  const authorized = await handleExternalPodcastAdmin(
    new Request("https://worker.example/admin/external-podcasts", {
      headers: { authorization: "Bearer a-long-random-admin-token-with-32-bytes-minimum" }
    }),
    env
  );
  assert.equal(authorized.status, 200);

  const rejected = await handleExternalPodcastAdmin(
    new Request("https://worker.example/admin/external-podcasts", {
      headers: { authorization: "Bearer wrong-token" }
    }),
    env
  );
  assert.equal(rejected.status, 401);
});


test("external RSS admin rejects weak tokens and oversized request bodies", async () => {
  const weak = await handleExternalPodcastAdmin(
    new Request("https://worker.example/admin/external-podcasts", {
      headers: { authorization: "Bearer short" }
    }),
    { EXTERNAL_ADMIN_TOKEN: "short", DB: { prepare() { return { async all() { return { results: [] }; } }; } } }
  );
  assert.equal(weak.status, 401);

  const oversized = await handleExternalPodcastAdmin(
    new Request("https://worker.example/admin/external-podcasts", {
      method: "POST",
      headers: {
        authorization: "Bearer a-long-random-admin-token-with-32-bytes-minimum",
        "content-type": "application/json"
      },
      body: JSON.stringify({ rss_url: "https://feeds.example.org/show.xml", padding: "x".repeat(5000) })
    }),
    { EXTERNAL_ADMIN_TOKEN: "a-long-random-admin-token-with-32-bytes-minimum", DB: {} }
  );
  assert.equal(oversized.status, 413);
});
