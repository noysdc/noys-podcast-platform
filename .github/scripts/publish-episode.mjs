import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const env = process.env;
const required = (key) => {
  const value = (env[key] || "").trim();
  if (!value) throw new Error("Missing required value: " + key);
  return value;
};
const repository = required("GITHUB_REPOSITORY");
const token = required("GH_TOKEN");
const markdownPath = required("EPISODE_MARKDOWN_PATH");
const requireFromPublisher = createRequire(path.join(required("RUNNER_TEMP"), "Podcast Platform-publisher", "package.json"));
const YAML = requireFromPublisher("yaml");

if (markdownPath.includes("\\") || markdownPath.startsWith("/") || markdownPath.split("/").includes("..")) {
  throw new Error("Markdown path must be a repository-relative path without '..'.");
}
const parts = markdownPath.split("/");
if (parts.length !== 4 || parts[0] !== "podcasts" || parts[2] !== "episodes" || !parts[3].endsWith(".md") || parts[3].startsWith("_")) {
  throw new Error("Expected path format: podcasts/{podcast-slug}/episodes/{audio-file-name}.md");
}
const podcastSlug = parts[1];
if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(podcastSlug)) throw new Error("Invalid podcast slug in Markdown path.");

const markdown = await readFile(markdownPath, "utf8");
if (!markdown.startsWith("---\n")) throw new Error("Markdown must start with YAML front matter (---).");
const closing = markdown.indexOf("\n---", 4);
if (closing < 0) throw new Error("Markdown YAML front matter is not closed.");
const frontMatterText = markdown.slice(4, closing);
const body = markdown.slice(closing + 4);
const document = YAML.parseDocument(frontMatterText, { uniqueKeys: true, prettyErrors: true });
if (document.errors.length) throw new Error("Invalid YAML front matter: " + document.errors.map(error => error.message).join("; "));
const metadata = document.toJSON();
if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) throw new Error("Episode front matter must be a YAML object.");

const showPath = path.join("podcasts", podcastSlug, "show.json");
const show = JSON.parse(await readFile(showPath, "utf8"));
if (!show.podcast_id || show.slug !== podcastSlug || !show.feed_url) throw new Error("Podcast show.json has invalid identity or feed_url.");

const audioFile = String(metadata.audio_file || "").trim();
const releaseTag = String(metadata.release_tag || "").trim();
const title = String(metadata.title || "").trim();
const description = String(metadata.description || "").trim();
if (!audioFile) throw new Error('Add "audio_file" to the Markdown front matter.');
if (!releaseTag) throw new Error('Add "release_tag" to the Markdown front matter.');
if (!title) throw new Error('Add "title" to the Markdown front matter.');
if (!description) throw new Error('Add "description" to the Markdown front matter.');
if (releaseTag.includes("/")) throw new Error("Release tags containing / are not supported.");
if (path.basename(audioFile) !== audioFile || !/\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(audioFile)) {
  throw new Error("audio_file must be an audio filename with a supported extension, not a path.");
}
const markdownBase = path.basename(markdownPath, ".md");
const audioBase = path.parse(audioFile).name;
if (markdownBase !== audioBase) {
  throw new Error('Filename mismatch: Markdown is "' + markdownBase + '.md" but audio_file is "' + audioFile + '". Their names must match exactly.');
}

const slugify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const episodeId = String(metadata.episode_id || slugify(markdownBase));
if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(episodeId)) throw new Error("episode_id must use lowercase English letters, numbers and hyphens (max 100 characters).");
const status = String(metadata.status || "draft");
const episodeType = String(metadata.episode_type || "full");
const explicit = metadata.explicit === true;
if (!["draft", "scheduled", "published", "archived"].includes(status)) throw new Error("Invalid status. Use draft, scheduled, published or archived.");
if (!["full", "trailer", "bonus"].includes(episodeType)) throw new Error("Invalid episode_type. Use full, trailer or bonus.");
if (status === "scheduled" && !metadata.published_at) throw new Error('A scheduled episode must have a future "published_at" date and time.');
const suppliedPublishedAt = String(metadata.published_at || "").trim();
let publishedAtIso = suppliedPublishedAt;
if (suppliedPublishedAt) {
  const publishedAt = new Date(suppliedPublishedAt);
  if (!Number.isFinite(publishedAt.getTime())) throw new Error("published_at must be a valid ISO 8601 date/time.");
  if (status === "scheduled" && publishedAt.getTime() <= Date.now()) throw new Error("For status scheduled, published_at must be in the future.");
  publishedAtIso = publishedAt.toISOString();
} else if (status === "published") {
  publishedAtIso = new Date().toISOString();
} else if (status === "scheduled") {
  throw new Error('A scheduled episode must have a future "published_at" date and time.');
} else {
  // Drafts and archived episodes do not get an artificial publication timestamp.
  publishedAtIso = "";
}

const numberOrUndefined = (value, label) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) throw new Error(label + " must be a positive whole number.");
  return number;
};
const episodeNumber = numberOrUndefined(metadata.episode_number, "episode_number");
const seasonNumber = numberOrUndefined(metadata.season_number, "season_number");

const parseTimestamp = (value, label) => {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  const raw = String(value ?? "").trim();
  if (/^\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
  const pieces = raw.split(":");
  if (pieces.length < 2 || pieces.length > 3 || pieces.some(piece => piece.trim() === "")) {
    throw new Error(label + ' must use seconds, MM:SS or HH:MM:SS (for example "12:34").');
  }
  const numbers = pieces.map(Number);
  if (numbers.some(number => !Number.isFinite(number) || number < 0)) throw new Error(label + " is not a valid timestamp.");
  if (numbers.slice(1).some(number => number >= 60)) throw new Error(label + " has an invalid minute or second value.");
  if (pieces.length === 2) return numbers[0] * 60 + numbers[1];
  return numbers[0] * 3600 + numbers[1] * 60 + numbers[2];
};
const validHttpUrl = (value, label) => {
  if (value === undefined || value === null || value === "") return undefined;
  let parsed;
  try { parsed = new URL(String(value)); } catch { throw new Error(label + " must be a complete http(s) URL."); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error(label + " must use http or https.");
  return parsed.toString();
};

const apiHeaders = {
  Accept: "application/vnd.github+json",
  Authorization: "Bearer " + token,
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Podcast-Platform-Publisher"
};
const releaseUrl = "https://api.github.com/repos/" + repository + "/releases/tags/" + encodeURIComponent(releaseTag);
const releaseResponse = await fetch(releaseUrl, { headers: apiHeaders });
if (!releaseResponse.ok) throw new Error("Could not read GitHub Release (HTTP " + releaseResponse.status + "). Check release_tag.");
const release = await releaseResponse.json();
const asset = (release.assets || []).find(item => item.name === audioFile);
if (!asset) throw new Error('Audio asset "' + audioFile + '" was not found in Release "' + releaseTag + '".');

const extensionMimeTypes = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", wav: "audio/wav", flac: "audio/flac" };
const extension = audioFile.split(".").pop().toLowerCase();
const releaseMimeType = (asset.content_type || "").split(";")[0].trim().toLowerCase();
const mimeType = releaseMimeType.startsWith("audio/") ? releaseMimeType : extensionMimeTypes[extension];
if (!mimeType) throw new Error("Unsupported audio type: " + audioFile);

const tempDir = await mkdtemp(path.join(tmpdir(), "podcast-platform-publish-"));
const tempFile = path.join(tempDir, audioFile);
let audioStat;
let durationSeconds;
try {
  const audioResponse = await fetch(asset.url, {
    headers: { ...apiHeaders, Accept: "application/octet-stream" },
    redirect: "follow"
  });
  if (!audioResponse.ok || !audioResponse.body) throw new Error("Could not download Release audio (HTTP " + audioResponse.status + ").");
  await pipeline(Readable.fromWeb(audioResponse.body), createWriteStream(tempFile));
  audioStat = await stat(tempFile);
  if (audioStat.size <= 0) throw new Error("Downloaded audio file is empty.");
  if (asset.size && audioStat.size !== asset.size) throw new Error("Audio size mismatch: GitHub says " + asset.size + " bytes, downloaded " + audioStat.size + " bytes.");

  let durationText;
  try {
    durationText = execFileSync("ffprobe", [
      "-v", "error", "-show_entries", "format=duration",
      "-of", "default=noprint_wrappers=1:nokey=1", tempFile
    ], { encoding: "utf8" }).trim();
  } catch {
    throw new Error("Could not read audio duration. Make sure the Release asset is a valid audio file.");
  }
  durationSeconds = Math.round(Number(durationText));
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new Error("Could not determine a valid audio duration.");
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

const rawTags = metadata.tags === undefined ? [] : metadata.tags;
if (!Array.isArray(rawTags) || rawTags.some(tag => typeof tag !== "string" || !tag.trim())) {
  throw new Error("tags must be a list of non-empty text values.");
}
const tags = [...new Set(rawTags.map(tag => tag.trim()))];

const people = metadata.people === undefined ? [] : metadata.people;
if (!Array.isArray(people) || people.some(person => !person || typeof person.name !== "string" || !person.name.trim())) {
  throw new Error("people must be a list of objects with a non-empty name.");
}

const chaptersMeta = metadata.chapters && typeof metadata.chapters === "object" && !Array.isArray(metadata.chapters)
  ? { ...metadata.chapters }
  : {};
const rawChapters = chaptersMeta.items === undefined ? [] : chaptersMeta.items;
if (!Array.isArray(rawChapters)) throw new Error("chapters.items must be a list.");
let previousStart = -1;
const chapterItems = rawChapters.map((chapter, index) => {
  if (!chapter || typeof chapter !== "object" || Array.isArray(chapter)) throw new Error("Chapter " + (index + 1) + " must be an object.");
  const startSeconds = parseTimestamp(chapter.time, "Chapter " + (index + 1) + " time");
  const chapterTitle = String(chapter.title || "").trim();
  if (!chapterTitle) throw new Error("Chapter " + (index + 1) + " needs a title.");
  if (startSeconds <= previousStart) throw new Error("Chapter timestamps must be in strictly ascending order with no duplicates.");
  if (startSeconds >= durationSeconds) throw new Error("Chapter " + (index + 1) + " starts at or after the end of the audio.");
  if (index === 0 && startSeconds !== 0) throw new Error("The first chapter must start at 00:00.");
  previousStart = startSeconds;
  const result = { ...chapter, time: String(chapter.time), start_seconds: startSeconds, title: chapterTitle };
  result.url = validHttpUrl(chapter.url, "Chapter " + (index + 1) + " url");
  result.img = validHttpUrl(chapter.img, "Chapter " + (index + 1) + " img");
  if (chapter.end_time !== undefined && chapter.end_time !== "") {
    const endSeconds = parseTimestamp(chapter.end_time, "Chapter " + (index + 1) + " end_time");
    if (endSeconds <= startSeconds || endSeconds > durationSeconds) throw new Error("Chapter " + (index + 1) + " end_time must be after its start and within the audio duration.");
    result.end_seconds = endSeconds;
  } else {
    delete result.end_seconds;
  }
  if (chapter.toc !== undefined && typeof chapter.toc !== "boolean") throw new Error("Chapter toc must be true or false.");
  return result;
});

const guid = String(metadata.guid || "urn:podcast-platform:" + podcastSlug + ":" + episodeId);
const audio = metadata.audio && typeof metadata.audio === "object" ? metadata.audio : {};
const updated = {
  ...metadata,
  episode_id: episodeId,
  podcast_id: show.podcast_id,
  guid,
  status,
  title,
  description,
  published_at: publishedAtIso,
  duration_seconds: durationSeconds,
  explicit,
  episode_type: episodeType,
  tags,
  audio: {
    ...audio,
    path: "/" + podcastSlug + "/audio/" + episodeId,
    mime_type: mimeType,
    length_bytes: audioStat.size,
    browser_download_url: asset.browser_download_url,
    asset_api_url: asset.url,
    storage_key: "release:" + releaseTag + "/" + audioFile
  }
};
if (metadata.subtitle !== undefined) updated.subtitle = String(metadata.subtitle);
if (episodeNumber !== undefined) updated.episode_number = episodeNumber;
else delete updated.episode_number;
if (seasonNumber !== undefined) updated.season_number = seasonNumber;
else delete updated.season_number;

if (chapterItems.length) {
  chaptersMeta.items = chapterItems;
  chaptersMeta.url = new URL("/" + podcastSlug + "/chapters/" + episodeId + ".json", show.feed_url).toString();
  chaptersMeta.mime_type = "application/json+chapters";
  updated.chapters = chaptersMeta;
} else if (metadata.chapters !== undefined) {
  chaptersMeta.items = [];
  delete chaptersMeta.url;
  updated.chapters = chaptersMeta;
}
if (metadata.transcript && typeof metadata.transcript === "object" && metadata.transcript.url) {
  metadata.transcript.url = validHttpUrl(metadata.transcript.url, "transcript.url");
  updated.transcript = metadata.transcript;
}

const serialized = YAML.stringify(updated, { lineWidth: 0 });
const output = "---\n" + serialized + "---" + body;
await writeFile(markdownPath, output, "utf8");

console.log("Episode Markdown updated successfully.");
console.log("Podcast: " + podcastSlug);
console.log("Episode ID: " + episodeId);
console.log("Markdown/audio name: " + markdownBase);
console.log("Duration: " + durationSeconds + " seconds");
console.log("Audio size: " + audioStat.size + " bytes");
console.log("Chapters: " + chapterItems.length);
console.log("Status: " + status);
console.log("Updated: " + markdownPath);
