import test from "node:test";
import assert from "node:assert/strict";
import { runScheduledChecks } from "../src/monitoring.js";

test("scheduled checks record D1, RSS, and missing-audio warning without exposing listener data", async () => {
  const records = [];
  const DB = {
    prepare(sql) {
      const first = async () => {
        if (sql === "SELECT 1 AS ok") return { ok: 1 };
        if (sql.includes("SELECT podcast_id FROM podcasts")) return { podcast_id: "sample" };
        return null;
      };
      return {
        first,
        bind(...values) {
          return {
            first,
            async run() { records.push({ sql, values }); }
          };
        }
      };
    }
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target === "https://sample.example/sample/feed.xml") {
      return new Response("<rss><channel><title>Podcast Platform</title></channel></rss>", { status: 200 });
    }
    if (target.includes("/contents/podcasts/sample/show.json")) {
      const show = { podcast_id: "sample", slug: "sample", title: "Podcast Platform", website_url: "https://sample.example", feed_url: "https://sample.example/sample/feed.xml" };
      return new Response(JSON.stringify(show), { status: 200 });
    }
    if (target.includes("/contents/podcasts/sample/episodes.json")) return new Response(JSON.stringify({ version: 1, podcast_slug: "sample", episodes: [] }), { status: 200 });
    throw new Error("Unexpected fetch " + target);
  };
  try {
    const result = await runScheduledChecks({
      DB, PUBLIC_ORIGIN: "https://sample.example", PRIMARY_PODCAST_SLUG: "sample",
      GITHUB_OWNER: "noysdc", GITHUB_REPO: "podcast-platform", GITHUB_BRANCH: "main", GITHUB_TOKEN: "read-token"
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(records.length, 3);
    assert.ok(records.some(row => row.values[1] === "database" && row.values[3] === "ok"));
    assert.ok(records.some(row => row.values[1] === "rss" && row.values[3] === "ok"));
    assert.ok(records.some(row => row.values[1] === "audio" && row.values[3] === "warning"));
    assert.ok(records.every(row => !row.sql.includes("ip_address") && !row.sql.includes("listener_fingerprint")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("scheduled checks fail closed when D1 is unavailable", async () => {
  assert.deepEqual(await runScheduledChecks({}), { ok: false, reason: "database_binding_missing" });
});
