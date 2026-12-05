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
  if (!/^\\s*<\\?xml|^\\s*<rss\\b/i.test(content)) throw new Error(`Generated RSS feed is invalid for podcast ${slug}`);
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
export async function getReleaseAsset(env, storageKey, rangeHeader, method = "GET", ifRangeHeader = null, browserDownloadUrl = null, lengthBytes = null) {
  const match = /^release:([^/]+)\/(.+)$/.exec(storageKey || "");
  if (!match) throw new Error("Unsupported audio storage_key. Expected release:TAG/ASSET_FILENAME.");
  const [, tag, filename] = match;
  if (browserDownloadUrl) {
    const downloadUrl = new URL(browserDownloadUrl);
    if (downloadUrl.protocol !== "https:" || downloadUrl.hostname !== "github.com" ||
        !downloadUrl.pathname.includes("/releases/download/")) {
      throw new Error("Invalid GitHub Release browser_download_url.");
    }
    if (method === "HEAD") return new Response(null, { status: 200, headers: {
      "Content-Type": "application/octet-stream",
      ...(Number.isSafeInteger(lengthBytes) && lengthBytes > 0 ? { "Content-Length": String(lengthBytes) } : {}),
      "Accept-Ranges": "bytes"
    }});
    const direct = await fetch(downloadUrl.toString(), {
      headers: { ...(rangeHeader ? { Range: rangeHeader } : {}), ...(ifRangeHeader ? { "If-Range": ifRangeHeader } : {}) },
      redirect: "follow"
    });
    if (!direct.ok && direct.status !== 416) throw new Error(`GitHub Release download returned HTTP ${direct.status}`);
    if (rangeHeader && direct.status === 200) throw new Error("Audio origin ignored the Range request; refusing to send the full file as a partial response.");
    return direct;
  }
  const release = await githubJson(`${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/releases/tags/${encodeURIComponent(tag)}`, env);
  const asset = (release.assets || []).find(x => x.name === filename);
  if (!asset) throw new Error("Audio asset not found in the configured GitHub Release.");
  if (method === "HEAD") return new Response(null, { status: 200, headers: {
    "Content-Type": "application/octet-stream", "Content-Length": String(asset.size), "Accept-Ranges": "bytes"
  }});
  const response = await fetch(asset.url, { headers: headers(env, {
    "Accept": "application/octet-stream", ...(rangeHeader ? { Range: rangeHeader } : {}), ...(ifRangeHeader ? { "If-Range": ifRangeHeader } : {})
  }), redirect: "follow" });
  if (!response.ok && response.status !== 416) throw new Error(`GitHub Release asset returned HTTP ${response.status}`);
  if (rangeHeader && response.status === 200) throw new Error("Audio origin ignored the Range request; refusing to send the full file as a partial response.");
  return response;
}
