import test from "node:test";
import assert from "node:assert/strict";
import { getReleaseAsset } from "../src/github.js";

const env = { GITHUB_OWNER: "example-owner", GITHUB_REPO: "sample-podcast-repository", GITHUB_TOKEN: "read-token" };

function mockReleaseFetch(assetResponse) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("/releases/tags/")) {
      return Response.json({
        assets: [{ name: "episode.mp3", size: 100, url: "https://api.github.com/repos/example-owner/sample-podcast-repository/releases/assets/1" }]
      });
    }
    if (String(url).includes("/releases/assets/")) {
      return new Response(null, { status: 302, headers: { location: "https://objects.githubusercontent.com/test/signed-asset" } });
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
    assert.equal(calls[2].options.headers.Range, "bytes=0-6");
    assert.equal(calls[2].options.headers["If-Range"], '"etag-v1"');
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


test("audio uses the prebuilt browser download URL without a GitHub API lookup", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const calls = [];
    globalThis.fetch = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      return new Response("partial", {
        status: 206,
        headers: { "content-range": "bytes 0-6/100", "content-length": "7" }
      });
    };
    const response = await getReleaseAsset(
      env, "release:v1/episode.mp3", "bytes=0-6", "GET", '"etag-v1"',
      "https://github.com/example-owner/sample-podcast-repository/releases/download/v1/episode.mp3", 100
    );
    assert.equal(response.status, 206);
    assert.equal(calls.length, 1);
    assert.ok(calls[0].url.includes("/releases/download/v1/episode.mp3"));
    assert.equal(calls[0].options.headers.Range, "bytes=0-6");
    assert.equal(calls[0].options.headers["If-Range"], '"etag-v1"');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("audio HEAD uses the published byte length without a network request", async () => {
  const originalFetch = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error("HEAD should not fetch"); };
    const response = await getReleaseAsset(
      env, "release:v1/episode.mp3", null, "HEAD", null,
      "https://github.com/example-owner/sample-podcast-repository/releases/download/v1/episode.mp3", 250000000
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-length"), "250000000");
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("private Release audio reuses a cached signed URL across Range requests", async () => {
  const originalFetch = globalThis.fetch;
  const assetApiUrl = "https://api.github.com/repos/example-owner/sample-podcast-repository/releases/assets/987654321";
  const signedUrl = "https://objects.githubusercontent.com/private-release/signed-asset-token";
  const calls = [];
  try {
    globalThis.fetch = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      if (String(url) === assetApiUrl) {
        return new Response(null, { status: 302, headers: { location: signedUrl } });
      }
      return new Response("partial", {
        status: 206,
        headers: { "content-range": "bytes 0-6/100", "content-length": "7" }
      });
    };
    const first = await getReleaseAsset(env, "release:v1/episode.mp3", "bytes=0-6", "GET", null, null, 100, assetApiUrl);
    const second = await getReleaseAsset(env, "release:v1/episode.mp3", "bytes=7-13", "GET", null, null, 100, assetApiUrl);
    assert.equal(first.status, 206);
    assert.equal(second.status, 206);
    assert.equal(calls.filter(call => call.url === assetApiUrl).length, 1);
    assert.equal(calls.filter(call => call.url === signedUrl).length, 2);
    assert.equal(calls[1].options.headers.Range, "bytes=0-6");
    assert.equal(calls[2].options.headers.Range, "bytes=7-13");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
