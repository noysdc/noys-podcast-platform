const API = "https://api.github.com";
const headers = (env, extra = {}) => ({
  "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Podcast Platform-Podcast-Worker",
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
async function rawText(env, path) {
  const branch = env.GITHUB_BRANCH || "main";
  const url = `https://raw.githubusercontent.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/${branch}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const response = await fetch(url, { headers: { "User-Agent": "Podcast-Platform-Worker" } });
  if (response.ok) return response.text();
  if (!env.GITHUB_TOKEN) throw new Error(`GitHub raw file unavailable (HTTP ${response.status}): ${path}`);
  return null;
}

async function repositoryFileJson(env, path) {
  const raw = await rawText(env, path);
  if (raw !== null) return JSON.parse(raw);
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const item = await githubJson(url, env);
  return JSON.parse(decodeContent(item.content));
}

export async function getPodcastConfig(env, slug) {
  validatePodcastSlug(slug);
  const root = env.PODCASTS_PATH || "podcasts";
  const show = await repositoryFileJson(env, `${root}/${slug}/show.json`);
  if (show.slug !== slug || !show.podcast_id) throw new Error(`Podcast config identity mismatch for ${slug}`);
  return show;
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
