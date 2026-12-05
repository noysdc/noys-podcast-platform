import test from "node:test";
import assert from "node:assert/strict";
import { getReleaseAsset } from "../src/github.js";

const env = { GITHUB_OWNER: "Podcast Platformdc", GITHUB_REPO: "Podcast Platform-podcast-rss" };

function mockReleaseFetch(assetResponse) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("/releases/tags/")) {
      return Response.json({
        assets: [{ name: "episode.mp3", size: 100, url: "https://api.github.test/assets/1" }]
      });
    }
    return assetResponse;
  };
  return calls;
}

test("audio origin forwards Range and If-Range and preserves 206", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const calls = mockReleaseFetch(new Response("partial", {
      status: 206,
      headers: { "content-range": "bytes 0-6/100", "content-length": "7" }
    }));
    const response = await getReleaseAsset(env, "release:v1/episode.mp3", "bytes=0-6", "GET", '"etag-v1"');
    assert.equal(response.status, 206);
    assert.equal(calls[1].options.headers.Range, "bytes=0-6");
    assert.equal(calls[1].options.headers["If-Range"], '"etag-v1"');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("audio origin must not silently ignore Range", async () => {
  const originalFetch = globalThis.fetch;
  try {
    mockReleaseFetch(new Response("full file", { status: 200 }));
    await assert.rejects(
      getReleaseAsset(env, "release:v1/episode.mp3", "bytes=0-6", "GET"),
      /ignored the Range request/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
