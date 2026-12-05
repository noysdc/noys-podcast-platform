import test from "node:test";
import assert from "node:assert/strict";
import { feedRedirectPaths, resolveRedirect, validateRedirectDestination } from "../src/redirects.js";

test("feed redirects cover the canonical route and primary compatibility alias", () => {
  assert.deepEqual(feedRedirectPaths("Podcast Platform", "Podcast Platform"), ["/Podcast Platform/feed.xml", "/feed.xml"]);
  assert.deepEqual(feedRedirectPaths("second-show", "Podcast Platform"), ["/second-show/feed.xml"]);
  assert.throws(() => feedRedirectPaths("../bad", "Podcast Platform"), /REDIRECT_SLUG_INVALID/);
});

test("redirect destinations require public HTTPS and cannot point back to Podcast Platform", () => {
  assert.equal(validateRedirectDestination("https://new.example/rss.xml", "https://Podcast Platform.example").hostname, "new.example");
  for (const url of ["http://new.example/rss.xml", "https://127.0.0.1/rss.xml", "https://localhost/rss.xml"]) {
    assert.throws(() => validateRedirectDestination(url, "https://Podcast Platform.example"));
  }
  assert.throws(() => validateRedirectDestination("https://Podcast Platform.example/Podcast Platform/feed.xml", "https://Podcast Platform.example"), /REDIRECT_SELF_TARGET/);
});

test("active redirect returns only the configured 301 or 302 and preserves HEAD", async () => {
  const DB = { prepare(sql) { return { bind(path) { return { async first() {
    assert.equal(path, "/Podcast Platform/feed.xml");
    return { id: "rule-1", destination_url: "https://new.example/rss.xml", status_code: 301 };
  } }; } }; } };
  const response = await resolveRedirect(new Request("https://Podcast Platform.example/Podcast Platform/feed.xml"), { DB, PUBLIC_ORIGIN: "https://Podcast Platform.example" });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get("location"), "https://new.example/rss.xml");
  const head = await resolveRedirect(new Request("https://Podcast Platform.example/Podcast Platform/feed.xml", { method: "HEAD" }), { DB, PUBLIC_ORIGIN: "https://Podcast Platform.example" });
  assert.equal(head.status, 301);
});

test("redirect resolver ignores writes and returns null without a matching rule", async () => {
  const DB = { prepare() { return { bind() { return { async first() { return null; } }; } }; } };
  assert.equal(await resolveRedirect(new Request("https://Podcast Platform.example/Podcast Platform/feed.xml", { method: "POST" }), { DB }), null);
  assert.equal(await resolveRedirect(new Request("https://Podcast Platform.example/Podcast Platform/feed.xml"), { DB }), null);
});

test("redirect resolver does not query D1 for unrelated paths", async () => {
  let queried = false;
  const DB = { prepare() { queried = true; return { bind() { return { async first() { return null; } }; } }; } };
  assert.equal(await resolveRedirect(new Request("https://Podcast Platform.example/Podcast Platform/audio/ep-1"), { DB }), null);
  assert.equal(queried, false);
});
