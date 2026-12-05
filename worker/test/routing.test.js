import test from "node:test";
import assert from "node:assert/strict";
import { routeFor } from "../src/index.js";

const env = { PRIMARY_PODCAST_SLUG: "sample" };

test("namespaced feed, audio and episode routes resolve to the requested podcast", () => {
  assert.deepEqual(routeFor("/show-two/feed.xml", env), { slug: "show-two", type: "feed" });
  assert.deepEqual(routeFor("/show-two/audio/episode-001", env), { slug: "show-two", type: "audio", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/show-two/e/episode-001", env), { slug: "show-two", type: "episode", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/show-two/chapters/episode-001.json", env), { slug: "show-two", type: "chapters", episodeId: "episode-001" });
});

test("legacy routes remain aliases for the primary podcast", () => {
  assert.deepEqual(routeFor("/feed.xml", env), { slug: "sample", type: "feed" });
  assert.deepEqual(routeFor("/audio/episode-001", env), { slug: "sample", type: "audio", episodeId: "episode-001" });
  assert.deepEqual(routeFor("/e/episode-001", env), { slug: "sample", type: "episode", episodeId: "episode-001" });
});

test("unknown and malformed paths do not resolve", () => {
  assert.equal(routeFor("/Show Two/feed.xml", env), null);
  assert.equal(routeFor("/show-two/audio/", env), null);
  assert.equal(routeFor("/not-a-route", env), null);
});


test("feed route serves a prebuilt RSS document with ETag and does not write on HEAD", async () => {
  const { default: worker } = await import("../src/index.js");
  const originalFetch = globalThis.fetch;
  const databaseCalls = [];
  const rss = '<?xml version="1.0"?><rss version="2.0"><channel><title>Feed Test</title></channel></rss>';
  const env = {
    GITHUB_OWNER: "example-owner",
    GITHUB_REPO: "podcast-platform",
    GITHUB_BRANCH: "main",
    GITHUB_TOKEN: "read-token",
    PUBLIC_ORIGIN: "https://worker.example",
    DB: {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              async first() {
                databaseCalls.push({ type: "first", sql, values });
                if (sql.includes("FROM redirects")) return null;
                return { found: 1 };
              },
              async run() { databaseCalls.push({ type: "run", sql, values }); }
            };
          }
        };
      }
    }
  };
  try {
    globalThis.fetch = async url => {
      const target = String(url);
      if (target.includes("/contents/podcasts/feed-test/show.json")) {
        return new Response(JSON.stringify({
          podcast_id: "feed-test", slug: "feed-test", title: "Feed Test",
          website_url: "https://show.example", feed_url: "https://worker.example/feed-test/feed.xml"
        }), { status: 200 });
      }
      if (target.includes("/contents/podcasts/feed-test/feed.xml")) {
        return new Response(rss, { status: 200, headers: { etag: '"rss-v1"' } });
      }
      throw new Error("Unexpected fetch " + target);
    };

    const first = await worker.fetch(new Request("https://worker.example/feed-test/feed.xml"), env);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("etag"), '"rss-v1"');
    assert.equal(await first.text(), rss);

    const conditional = await worker.fetch(new Request("https://worker.example/feed-test/feed.xml", {
      headers: { "if-none-match": '"rss-v1"' }
    }), env);
    assert.equal(conditional.status, 304);

    const writesBeforeHead = databaseCalls.filter(call => call.type === "run").length;
    const head = await worker.fetch(new Request("https://worker.example/feed-test/feed.xml", { method: "HEAD" }), env);
    assert.equal(head.status, 200);
    assert.equal(databaseCalls.filter(call => call.type === "run").length, writesBeforeHead);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
