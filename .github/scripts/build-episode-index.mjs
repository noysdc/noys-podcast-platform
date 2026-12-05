import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { validateEpisodeMetadata } from "../../worker/src/episodes.js";
import { buildRss } from "../../worker/src/rss.js";

const root = "podcasts";
const entries = await readdir(root, { withFileTypes: true });
let written = 0;
const releaseLookup = new Map();

async function enrichReleaseAsset(metadata, cachedAssets) {
  const audio = metadata.audio;
  if (!audio || typeof audio !== "object" || !audio.storage_key) return;
  const match = /^release:([^/]+)\/(.+)$/.exec(audio.storage_key);
  if (!match) return;
  const [, tag, filename] = match;
  const repository = process.env.GITHUB_REPOSITORY || "";
  if (!repository) return;
  if (!audio.browser_download_url) {
    audio.browser_download_url = `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(filename)}`;
  }
  if (audio.asset_api_url) return;
  const cachedUrl = cachedAssets.get(audio.storage_key);
  if (cachedUrl) { audio.asset_api_url = cachedUrl; return; }
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Release asset metadata lookup failed: GH_TOKEN is unavailable.");
  let release = releaseLookup.get(tag);
  if (!release) {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases/tags/${encodeURIComponent(tag)}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Podcast-Platform-Index-Builder"
      }
    });
    if (!response.ok) throw new Error(`Release asset metadata lookup failed: GitHub API HTTP ${response.status} for ${tag}.`);
    release = await response.json();
    releaseLookup.set(tag, release);
  }
  const asset = (release.assets || []).find(item => item.name === filename);
  if (!asset?.url) throw new Error(`Release asset metadata lookup failed: ${filename} was not found in ${tag}.`);
  audio.asset_api_url = asset.url;
  audio.browser_download_url = asset.browser_download_url || audio.browser_download_url;
  audio.length_bytes = audio.length_bytes || asset.size;
}

for (const entry of entries) {
  if (!entry.isDirectory() || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.name)) continue;
  const podcastDir = path.join(root, entry.name);
  const episodeDir = path.join(podcastDir, "episodes");
  let show;
  try {
    show = JSON.parse(await readFile(path.join(podcastDir, "show.json"), "utf8"));
  } catch {
    continue;
  }

  let files;
  try {
    files = await readdir(episodeDir, { withFileTypes: true });
  } catch {
    console.warn(`Skipping ${entry.name}: episodes directory not found.`);
    continue;
  }

  const cachedAssets = new Map();
  try {
    const oldIndex = JSON.parse(await readFile(path.join(podcastDir, "episodes.json"), "utf8"));
    for (const record of oldIndex.episodes || []) {
      const audio = record.metadata?.audio;
      if (audio?.storage_key && audio.asset_api_url) cachedAssets.set(audio.storage_key, audio.asset_api_url);
    }
  } catch {}
  const episodes = [];
  for (const file of files) {
    if (!file.isFile() || !file.name.toLowerCase().endsWith(".md") ||
        file.name.toLowerCase() === "readme.md" || file.name.startsWith("_")) continue;
    const fullPath = path.join(episodeDir, file.name);
    try {
      const source = await readFile(fullPath, "utf8");
      if (!source.startsWith("---\n")) throw new Error("Missing YAML front matter");
      const end = source.indexOf("\n---", 4);
      if (end < 0) throw new Error("Unclosed YAML front matter");
      const metadata = parse(source.slice(4, end), { uniqueKeys: true, stringKeys: true });
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
        throw new Error("Episode metadata must be a YAML mapping");
      }
      await enrichReleaseAsset(metadata, cachedAssets);
      episodes.push({ file: file.name, metadata });
    } catch (error) {
      if (String(error.message).startsWith("Release asset metadata lookup failed:")) throw error;
      console.warn(`Skipping invalid episode ${fullPath}: ${error.message}`);
    }
  }

  episodes.sort((a, b) =>
    String(b.metadata.published_at || "").localeCompare(String(a.metadata.published_at || ""))
  );
  const output = JSON.stringify({ version: 1, podcast_slug: entry.name, episodes }, null, 2) + "\n";
  const target = path.join(podcastDir, "episodes.json");
  let previous = "";
  try { previous = await readFile(target, "utf8"); } catch {}
  if (previous !== output) {
    await writeFile(target, output, "utf8");
    console.log(`Updated ${target}: ${episodes.length} readable episode records.`);
    written++;
  } else {
    console.log(`Unchanged ${target}: ${episodes.length} episode records.`);
  }

  const publicEpisodes = [];
  for (const record of episodes) {
    try {
      const normalized = validateEpisodeMetadata(record.metadata, show, Date.now());
      if (normalized) publicEpisodes.push(normalized);
    } catch (error) {
      console.warn(`Excluding invalid episode from RSS ${record.file}: ${error.message}`);
    }
  }
  try {
    const feed = buildRss(show, publicEpisodes, new URL(show.feed_url).origin);
    const feedPath = path.join(podcastDir, "feed.xml");
    let previousFeed = "";
    try { previousFeed = await readFile(feedPath, "utf8"); } catch {}
    if (previousFeed !== feed) {
      await writeFile(feedPath, feed, "utf8");
      console.log(`Updated ${feedPath}: ${publicEpisodes.length} published episodes.`);
      written++;
    } else {
      console.log(`Unchanged ${feedPath}: ${publicEpisodes.length} published episodes.`);
    }
  } catch (error) {
    console.warn(`Could not build RSS for ${entry.name}: ${error.message}`);
  }
}

console.log(`Episode indexes updated: ${written}.`);
