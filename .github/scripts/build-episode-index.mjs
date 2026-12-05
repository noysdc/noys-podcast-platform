import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { validateEpisodeMetadata } from "../../worker/src/episodes.js";
import { buildRss } from "../../worker/src/rss.js";

const root = "podcasts";
const entries = await readdir(root, { withFileTypes: true });
let written = 0;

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
      if (metadata.audio && typeof metadata.audio === "object" && metadata.audio.storage_key) {
        const release = /^release:([^/]+)\/(.+)$/.exec(metadata.audio.storage_key);
        if (release && !metadata.audio.browser_download_url) {
          const repository = process.env.GITHUB_REPOSITORY || "";
          if (repository) {
            metadata.audio.browser_download_url = `https://github.com/${repository}/releases/download/${encodeURIComponent(release[1])}/${encodeURIComponent(release[2])}`;
          }
        }
      }
      episodes.push({ file: file.name, metadata });
    } catch (error) {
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
