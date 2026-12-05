import test from "node:test";
import assert from "node:assert/strict";
import { recordAudioRequest, recordFeedRequest, classifyAgent } from "../src/analytics.js";

function fakeDb() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...values) {
          return { async run() { calls.push({ sql, values }); } };
        }
      };
    }
  };
}

test("audio analytics bind count matches SQL placeholders and HEAD adds no bytes", async () => {
  const DB = fakeDb();
  await recordAudioRequest(
    { DB, ANALYTICS_TIME_ZONE: "UTC" },
    { method: "HEAD", headers: new Headers({ "user-agent": "Castbox" }), cf: { country: "DE" } },
    "show-a", "episode-001",
    new Response(null, { status: 200, headers: { "content-length": "5000" } }),
    classifyAgent("Castbox")
  );
  assert.equal(DB.calls.length, 1);
  const call = DB.calls[0];
  assert.equal((call.sql.match(/\?/g) || []).length, call.values.length);
  assert.equal(call.values.at(-1), 0);
  assert.equal(call.values[1], "show-a");
});

test("feed analytics bind count matches SQL placeholders and podcast scope is retained", async () => {
  const DB = fakeDb();
  await recordFeedRequest(
    { DB, ANALYTICS_TIME_ZONE: "UTC" },
    { headers: new Headers({ "if-none-match": "etag", "user-agent": "Overcast" }), cf: { country: "US" } },
    "show-b", new Response("ok", { status: 200 }), classifyAgent("Overcast")
  );
  assert.equal(DB.calls.length, 1);
  const call = DB.calls[0];
  assert.equal((call.sql.match(/\?/g) || []).length, call.values.length);
  assert.equal(call.values[1], "show-b");
  assert.equal(call.values[5], 1);
});


test("Range requests are tracked separately and do not inflate full audio request counts", async () => {
  const DB = fakeDb();
  await recordAudioRequest(
    { DB, ANALYTICS_TIME_ZONE: "UTC" },
    { method: "GET", headers: new Headers({ range: "bytes=0-99", "user-agent": "Overcast" }), cf: { country: "US" } },
    "show-a", "episode-001",
    new Response("partial", { status: 206, headers: { "content-length": "100" } }),
    classifyAgent("Overcast")
  );
  const call = DB.calls[0];
  assert.equal(call.values[6], 0);
  assert.equal(call.values[7], 1);
  assert.equal(call.values[10], 1);
});
