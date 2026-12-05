import { validatePublicFeedUrl } from "./external.js";

export function validateRedirectDestination(raw, publicOrigin = "") {
  const url = validatePublicFeedUrl(raw);
  if (publicOrigin) {
    const current = new URL(publicOrigin);
    if (url.origin === current.origin || url.hostname === current.hostname) {
      throw new Error("REDIRECT_SELF_TARGET");
    }
  }
  url.hash = "";
  return url;
}

export function feedRedirectPaths(slug, primarySlug = "Podcast Platform") {
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(String(slug || ""))) {
    throw new Error("REDIRECT_SLUG_INVALID");
  }
  const paths = [`/${slug}/feed.xml`];
  if (slug === primarySlug) paths.push("/feed.xml");
  return paths;
}

export async function resolveRedirect(request, env) {
  if (!env.DB || !["GET", "HEAD"].includes(request.method)) return null;
  const source = new URL(request.url);
  if (source.pathname !== "/feed.xml" && !/^\/[a-z0-9][a-z0-9-]{0,79}\/feed\.xml$/.test(source.pathname)) return null;
  const rule = await env.DB.prepare(
    "SELECT id,destination_url,status_code FROM redirects WHERE source_path=? AND is_active=1 LIMIT 1"
  ).bind(source.pathname).first();
  if (!rule) return null;

  let destination;
  try {
    destination = validateRedirectDestination(rule.destination_url, env.PUBLIC_ORIGIN || source.origin);
  } catch (error) {
    console.error("Blocked invalid redirect rule", rule.id, error);
    return new Response("Redirect configuration error", {
      status: 503,
      headers: { "cache-control": "no-store" }
    });
  }

  if (destination.href === source.href || destination.origin === source.origin) {
    console.error("Blocked redirect loop", rule.id);
    return new Response("Redirect loop blocked", {
      status: 508,
      headers: { "cache-control": "no-store" }
    });
  }

  const status = Number(rule.status_code) === 301 ? 301 : 302;
  return new Response(null, {
    status,
    headers: {
      Location: destination.toString(),
      "Cache-Control": status === 301 ? "public, max-age=3600" : "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
