const API = "https://api.github.com";
const headers = (env, extra = {}) => ({
  "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Podcast-Platform-Worker",
  ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}), ...extra
});
async function githubResponse(url, env, extra = {}) {
  const response = await fetch(url, { headers: headers(env, extra) });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${url}`);
  return response;
}
async function githubJson(url, env) { return (await githubResponse(url, env)).json(); }
function decodeContent(base64) {
  const binary = atob(base64.replace(/\\n/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
}
const slugPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;
export function validatePodcastSlug(slug) {
  if (!slugPattern.test(String(slug || ""))) throw new Error("Invalid podcast slug.");
  return slug;
}
async function repositoryFileJson(env, path) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required for authenticated GitHub reads.");
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const response = await githubResponse(url, env, { Accept: "application/vnd.github.raw+json" });
  return JSON.parse(await response.text());
}

export async function getPodcastConfig(env, slug) {
  validatePodcastSlug(slug);
  const root = env.PODCASTS_PATH || "podcasts";
  const show = await repositoryFileJson(env, `${root}/${slug}/show.json`);
  if (show.slug !== slug || !show.podcast_id) throw new Error(`Podcast config identity mismatch for ${slug}`);
  for (const field of ["website_url", "feed_url"]) {
    let parsed;
    try { parsed = new URL(show[field]); } catch { throw new Error(`Podcast ${field} must be a complete public URL.`); }
    if (!["http:", "https:"].includes(parsed.protocol) || /example\.com|YOUR[-_ ]|REPLACE[-_ ]WITH/i.test(show[field])) {
      throw new Error(`Replace the sample placeholder in podcast ${field} before publishing.`);
    }
  }
  if (show.image_url) {
    let image;
    try { image = new URL(show.image_url); } catch { throw new Error("Podcast image_url must be a complete URL."); }
    if (!["http:", "https:"].includes(image.protocol) || /example\.com|YOUR[-_ ]|REPLACE[-_ ]WITH/i.test(show.image_url)) {
      throw new Error("Replace the sample placeholder in podcast image_url before publishing.");
    }
  }
  return show;
}

export async function getPodcastFeed(env, slug) {
  validatePodcastSlug(slug);
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required for authenticated GitHub reads.");
  const root = env.PODCASTS_PATH || "podcasts";
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${root}/${slug}/feed.xml?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const response = await githubResponse(url, env, { Accept: "application/vnd.github.raw+json" });
  const content = await response.text();
  if (!/^\s*<\?xml|^\s*<rss\b/i.test(content)) throw new Error(`Generated RSS feed is invalid for podcast ${slug}`);
  return { content, etag: response.headers.get("etag") || null };
}

export async function getPodcastEpisodes(env, slug) {
  validatePodcastSlug(slug);
  const root = env.PODCASTS_PATH || "podcasts";
  const indexPath = `${root}/${slug}/episodes.json`;
  try {
    const index = await repositoryFileJson(env, indexPath);
    if (index?.version !== 1 || index.podcast_slug !== slug || !Array.isArray(index.episodes)) {
      throw new Error(`Invalid generated episode index for podcast ${slug}`);
    }
    return index.episodes;
  } catch (error) {
    if (!/404|Not Found|raw file unavailable/i.test(String(error.message))) throw error;
    // Bootstrap compatibility for podcasts whose generated index has not been created yet.
    const directory = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${root}/${slug}/episodes?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
    const items = await githubJson(directory, env);
    if (!Array.isArray(items)) throw new Error(`Episode directory missing for podcast ${slug}`);
    const markdownFiles = items.filter(x => x.type === "file" && x.name.toLowerCase().endsWith(".md") &&
      x.name.toLowerCase() !== "readme.md" && !x.name.startsWith("_"));
    return Promise.all(markdownFiles.map(async item => {
      const file = await githubJson(item.url, env);
      return { file: item.name, source: decodeContent(file.content) };
    }));
  }
}
const releaseAssetRedirectCache = new Map();
const RELEASE_REDIRECT_TTL_MS = 3 * 60 * 1000;

async function fetchSignedReleaseAsset(env, assetApiUrl, rangeHeader, ifRangeHeader) {
  const parsed = new URL(assetApiUrl);
  if (parsed.protocol !== "https:" || parsed.hostname !== "api.github.com" ||
      !parsed.pathname.includes("/releases/assets/")) {
    throw new Error("Invalid GitHub Release asset API URL.");
  }
  const cacheKey = parsed.toString();
  const download = async refresh => {
    const cached = !refresh && releaseAssetRedirectCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return { url: cached.url };
    const response = await fetch(cacheKey, {
      headers: headers(env, { Accept: "application/octet-stream", ...(rangeHeader ? { Range: rangeHeader } : {}), ...(ifRangeHeader ? { "If-Range": ifRangeHeader } : {}) }),
      redirect: "manual"
    });
    if (response.status === 302 || response.status === 301 || response.status === 303) {
      const location = response.headers.get("location");
      if (!location) throw new Error("GitHub Release API redirect did not include a download URL.");
      releaseAssetRedirectCache.set(cacheKey, { url: location, expiresAt: Date.now() + RELEASE_REDIRECT_TTL_MS });
      return { url: location };
    }
    if (!response.ok && response.status !== 416) {
      throw new Error(`GitHub Release asset API returned HTTP ${response.status}`);
    }
    return { response };
  };
  let target = await download(false);
  if (target.response) {
    if (rangeHeader && target.response.status === 200) throw new Error("GitHub Release API ignored the Range request.");
    return target.response;
  }
  const requestHeaders = {
    ...(rangeHeader ? { Range: rangeHeader } : {}),
    ...(ifRangeHeader ? { "If-Range": ifRangeHeader } : {})
  };
  let response = await fetch(target.url, { headers: requestHeaders, redirect: "follow" });
  if (response.status === 403 || response.status === 404) {
    releaseAssetRedirectCache.delete(cacheKey);
    target = await download(true);
    if (target.response) {
      if (rangeHeader && target.response.status === 200) throw new Error("GitHub Release API ignored the Range request.");
      return target.response;
    }
    response = await fetch(target.url, { headers: requestHeaders, redirect: "follow" });
  }
  if (!response.ok && response.status !== 416) throw new Error(`Signed GitHub Release download returned HTTP ${response.status}`);
  if (rangeHeader && response.status === 200) {
    throw new Error("Audio origin ignored the Range request; refusing to send the full file as a partial response.");
  }
  return response;
}

export async function getReleaseAsset(env, storageKey, rangeHeader, method = "GET", ifRangeHeader = null, browserDownloadUrl = null, lengthBytes = null, assetApiUrl = null) {
  const match = /^release:([^/]+)\/(.+)$/.exec(storageKey || "");
  if (!match) throw new Error("Unsupported audio storage_key. Expected release:TAG/ASSET_FILENAME.");
  const [, tag, filename] = match;
  if (method === "HEAD") return new Response(null, { status: 200, headers: {
    "Content-Type": "application/octet-stream",
    ...(Number.isSafeInteger(lengthBytes) && lengthBytes > 0 ? { "Content-Length": String(lengthBytes) } : {}),
    "Accept-Ranges": "bytes"
  }});
  if (assetApiUrl) return fetchSignedReleaseAsset(env, assetApiUrl, rangeHeader, ifRangeHeader);
  if (browserDownloadUrl) {
    const downloadUrl = new URL(browserDownloadUrl);
    if (downloadUrl.protocol !== "https:" || downloadUrl.hostname !== "github.com" ||
        !downloadUrl.pathname.includes("/releases/download/")) {
      throw new Error("Invalid GitHub Release browser_download_url.");
    }
    const direct = await fetch(downloadUrl.toString(), {
      headers: { ...(rangeHeader ? { Range: rangeHeader } : {}), ...(ifRangeHeader ? { "If-Range": ifRangeHeader } : {}) },
      redirect: "follow"
    });
    if ((direct.status === 403 || direct.status === 404) && env.GITHUB_TOKEN) {
      const release = await githubJson(`${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/releases/tags/${encodeURIComponent(tag)}`, env);
      const asset = (release.assets || []).find(item => item.name === filename);
      if (!asset) throw new Error("Audio asset not found in the configured GitHub Release.");
      return fetchSignedReleaseAsset(env, asset.url, rangeHeader, ifRangeHeader);
    }
    if (!direct.ok && direct.status !== 416) throw new Error(`GitHub Release download returned HTTP ${direct.status}`);
    if (rangeHeader && direct.status === 200) throw new Error("Audio origin ignored the Range request; refusing to send the full file as a partial response.");
    return direct;
  }
  const release = await githubJson(`${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/releases/tags/${encodeURIComponent(tag)}`, env);
  const asset = (release.assets || []).find(x => x.name === filename);
  if (!asset) throw new Error("Audio asset not found in the configured GitHub Release.");
  return fetchSignedReleaseAsset(env, asset.url, rangeHeader, ifRangeHeader);
}
