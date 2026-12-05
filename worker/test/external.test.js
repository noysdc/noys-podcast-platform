import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed, validatePublicFeedUrl } from "../src/external.js";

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
