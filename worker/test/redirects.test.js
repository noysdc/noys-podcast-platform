import test from "node:test";
import assert from "node:assert/strict";
import { feedRedirectPaths, resolveRedirect, validateRedirectDestination } from "../src/redirects.js";

test("feed redirects cover the canonical route and primary compatibility alias", () => {
  assert.deepEqual(feedRedirectPaths("sample", "sample"), ["/sample/feed.xml", "/feed.xml"]);
  assert.deepEqual(feedRedirectPaths("second-show", "sample"), ["/second-show/feed.xml"]);
  assert.throws(() => feedRedirectPaths("../bad", "sample"), /REDIRECT_SLUG_INVALID/);
});

test("redirect destinations require public HTTPS and cannot point back to Podcast Platform", () => {
  assert.equal(validateRedirectDestination("https://new.example/rss.xml", "https://sample.example").hostname, "new.example");
  for (const url of ["http://new.example/rss.xml", "https://127.0.0.1/rss.xml", "https://localhost/rss.xml"]) {
    assert.throws(() => validateRedirectDestination(url, "https://sample.example"));
  }
  assert.throws(() => validateRedirectDestination("https://sample.example/sample/feed.xml", "https://sample.example"), /REDIRECT_SELF_TARGET/);
});

test("active redirect returns only the configured 301 or 302 and preserves HEAD", async () => {
  const DB = { prepare(sql) { return { bind(path) { return { async first() {
    assert.equal(path, "/sample/feed.xml");
    return { id: "rule-1", destination_url: "https://new.example/rss.xml", status_code: 301 };
  } }; } }; } };
  const response = await resolveRedirect(new Request("https://sample.example/sample/feed.xml"), { DB, PUBLIC_ORIGIN: "https://sample.example" });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get("location"), "https://new.example/rss.xml");
  const head = await resolveRedirect(new Request("https://sample.example/sample/feed.xml", { method: "HEAD" }), { DB, PUBLIC_ORIGIN: "https://sample.example" });
  assert.equal(head.status, 301);
});

test("redirect resolver ignores writes and returns null without a matching rule", async () => {
  const DB = { prepare() { return { bind() { return { async first() { return null; } }; } }; } };
  assert.equal(await resolveRedirect(new Request("https://sample.example/sample/feed.xml", { method: "POST" }), { DB }), null);
  assert.equal(await resolveRedirect(new Request("https://sample.example/sample/feed.xml"), { DB }), null);
});

test("redirect resolver does not query D1 for unrelated paths", async () => {
  let queried = false;
  const DB = { prepare() { queried = true; return { bind() { return { async first() { return null; } }; } }; } };
  assert.equal(await resolveRedirect(new Request("https://sample.example/sample/audio/ep-1"), { DB }), null);
  assert.equal(queried, false);
});
