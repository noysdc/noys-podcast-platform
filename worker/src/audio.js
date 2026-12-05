import { getReleaseAsset } from "./github.js";

const passthrough = ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"];

export async function serveAudio(request, env, episode) {
  const method = request.method;
  if (!["GET", "HEAD"].includes(method)) return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  const upstream = await getReleaseAsset(env, episode.audio.storage_key, request.headers.get("range"), method, request.headers.get("if-range"));
  const headers = new Headers();
  for (const key of passthrough) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Type", episode.audio.mime_type || "audio/mpeg");
  headers.set("Cache-Control", "public, max-age=300");
  return new Response(method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
}
