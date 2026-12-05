import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function database() {
  return { prepare() { return { async first() { return { ok: 1 }; } }; } };
}

test("health requires authenticated GitHub reads even for a public repository", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), {
    DB: database(),
    GITHUB_OWNER: "sample-owner",
    GITHUB_REPO: "sample-repo",
    GITHUB_TOKEN: "read-token",
    PUBLIC_ORIGIN: "https://worker.example"
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.githubConfigured, true);
  assert.equal(body.databaseConnected, true);
  assert.equal(body.publicOriginConfigured, true);
});

test("health reports missing repository configuration", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), {
    DB: database(),
    GITHUB_OWNER: "sample-owner",
    PUBLIC_ORIGIN: "https://worker.example"
  });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.githubConfigured, false);
});

test("health rejects an unconfigured Worker origin placeholder", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), {
    DB: database(),
    GITHUB_OWNER: "sample-owner",
    GITHUB_REPO: "sample-repo",
    PUBLIC_ORIGIN: "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev"
  });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.publicOriginConfigured, false);
  assert.equal(body.status, "configuration_required");
});

test("health rejects a malformed public origin", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), {
    DB: database(),
    GITHUB_OWNER: "sample-owner",
    GITHUB_REPO: "sample-repo",
    PUBLIC_ORIGIN: "not-a-url"
  });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.publicOriginConfigured, false);
});
