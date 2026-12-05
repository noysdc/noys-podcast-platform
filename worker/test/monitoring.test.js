import test from "node:test";
import assert from "node:assert/strict";
import { runScheduledChecks } from "../src/monitoring.js";

test("scheduled checks record D1, RSS, and missing-audio warning without exposing listener data", async () => {
  const records = [];
  const DB = {
    prepare(sql) {
      const first = async () => {
        if (sql === "SELECT 1 AS ok") return { ok: 1 };
        if (sql.includes("SELECT podcast_id FROM podcasts")) return { podcast_id: "Podcast Platform" };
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
    if (target === "https://Podcast Platform.example/Podcast Platform/feed.xml") {
      return new Response("<rss><channel><title>Podcast Platform</title></channel></rss>", { status: 200 });
    }
    if (target.includes("/contents/podcasts/Podcast Platform/show.json")) {
      const show = { podcast_id: "Podcast Platform", slug: "Podcast Platform", title: "Podcast Platform" };
      return Response.json({ content: btoa(JSON.stringify(show)), encoding: "base64" });
    }
    if (target.includes("/contents/podcasts/Podcast Platform/episodes")) return Response.json([]);
    throw new Error("Unexpected fetch " + target);
  };
  try {
    const result = await runScheduledChecks({
      DB, PUBLIC_ORIGIN: "https://Podcast Platform.example", PRIMARY_PODCAST_SLUG: "Podcast Platform",
      GITHUB_OWNER: "Podcast Platformdc", GITHUB_REPO: "Podcast Platform-podcast-rss", GITHUB_BRANCH: "main"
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
