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
export async function getPodcastConfig(env, slug) {
  validatePodcastSlug(slug);
  const root = env.PODCASTS_PATH || "podcasts";
  const path = `${root}/${slug}/show.json`;
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const item = await githubJson(url, env);
  const show = JSON.parse(decodeContent(item.content));
  if (show.slug !== slug || !show.podcast_id) throw new Error(`Podcast config identity mismatch for ${slug}`);
  return show;
}
export async function getPodcastEpisodes(env, slug) {
  validatePodcastSlug(slug);
  const root = env.PODCASTS_PATH || "podcasts";
  const path = `${root}/${slug}/episodes`;
  const url = `${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const items = await githubJson(url, env);
  if (!Array.isArray(items)) throw new Error(`Episode directory missing for podcast ${slug}`);
  // Only episode documents belong here; ignore README and the underscore-prefixed template.
  const markdownFiles = items.filter(x =>
    x.type === "file" &&
    x.name.toLowerCase().endsWith(".md") &&
    x.name.toLowerCase() !== "readme.md" &&
    !x.name.startsWith("_")
  );
  return Promise.all(markdownFiles.map(async item => {
    const file = await githubJson(item.url, env);
    return decodeContent(file.content);
  }));
}
export async function getReleaseAsset(env, storageKey, rangeHeader, method = "GET", ifRangeHeader = null) {
  const match = /^release:([^/]+)\/(.+)$/.exec(storageKey || "");
  if (!match) throw new Error("Unsupported audio storage_key. Expected release:TAG/ASSET_FILENAME.");
  const [, tag, filename] = match;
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
