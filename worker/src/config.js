export function isPublicOriginConfigured(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const raw = value.trim();
  if (/(?:YOUR[-_]|REPLACE[-_ ]WITH|<[^>]+>)/i.test(raw)) return false;
  try {
    const url = new URL(raw);
    return ["http:", "https:"].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash;
  } catch {
    return false;
  }
}
