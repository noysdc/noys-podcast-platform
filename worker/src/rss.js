const esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const cdata = value => `<![CDATA[${String(value ?? "").replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;
const duration = seconds => {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  return [h, m, s].map((n, i) => i === 0 ? String(n) : String(n).padStart(2, "0")).join(":");
};
export function buildRss(show, episodes, origin) {
  const base = origin.replace(/\/$/, "");
  const categories = (show.category || []).map(c => `<itunes:category text="${esc(c.name)}">${c.subcategory ? `<itunes:category text="${esc(c.subcategory)}"/>` : ""}</itunes:category>`).join("");
  const items = episodes.map(ep => {
    const enclosure = `${base}${ep.audio.path}`;
    const image = ep.image || show.image_url;
    const people = (ep.people || []).map(p => `<podcast:person role="${esc(p.role || "host")}"${p.href ? ` href="${esc(p.href)}"` : ""}${p.image ? ` img="${esc(p.image)}"` : ""}>${esc(p.name)}</podcast:person>`).join("");
    const chapters = ep.chapters?.url ? `<podcast:chapters url="${esc(ep.chapters.url)}" type="${esc(ep.chapters.mime_type || "application/json+chapters")}"/>` : "";
    const transcript = ep.transcript?.url ? `<podcast:transcript url="${esc(ep.transcript.url)}" type="${esc(ep.transcript.mime_type || "text/vtt")}" language="${esc(ep.transcript.language || "fa")}"/>` : "";
    return `<item>
      <title>${esc(ep.title)}</title>
      ${ep.subtitle ? `<itunes:subtitle>${esc(ep.subtitle)}</itunes:subtitle>` : ""}
      <guid isPermaLink="false">${esc(ep.guid)}</guid>
      <link>${base}/${encodeURIComponent(show.slug)}/e/${encodeURIComponent(ep.episode_id)}</link>
      <description>${cdata(ep.description)}</description>
      <pubDate>${new Date(ep.published_at).toUTCString()}</pubDate>
      <enclosure url="${esc(enclosure)}" length="${ep.audio.length_bytes}" type="${esc(ep.audio.mime_type || "audio/mpeg")}"/>
      <itunes:duration>${duration(ep.duration_seconds)}</itunes:duration>
      <itunes:explicit>${ep.explicit ? "true" : "false"}</itunes:explicit>
      ${image ? `<itunes:image href="${esc(image)}"/>` : ""}
      ${Number.isInteger(ep.episode_number) ? `<itunes:episode>${ep.episode_number}</itunes:episode>` : ""}
      ${Number.isInteger(ep.season_number) ? `<itunes:season>${ep.season_number}</itunes:season>` : ""}
      <itunes:episodeType>${esc(ep.episode_type || "full")}</itunes:episodeType>
      ${ep.tags?.length ? `<itunes:keywords>${esc(ep.tags.join(","))}</itunes:keywords>` : ""}
      ${people}${chapters}${transcript}
    </item>`;
  }).join("\n");
  const owner = show.owner_email ? `<itunes:owner><itunes:name>${esc(show.owner_name || show.author)}</itunes:name><itunes:email>${esc(show.owner_email)}</itunes:email></itunes:owner>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(show.title)}</title>
<link>${esc(show.website_url)}</link>
<language>${esc(show.language || "fa-IR")}</language>
<description>${cdata(show.description)}</description>
<itunes:author>${esc(show.author || show.title)}</itunes:author>
<itunes:subtitle>${esc(show.subtitle || "")}</itunes:subtitle>
${show.keywords?.length ? `<itunes:keywords>${esc(show.keywords.join(","))}</itunes:keywords>` : ""}
<itunes:summary>${cdata(show.description)}</itunes:summary>
<itunes:type>${esc(show.itunes_type || "episodic")}</itunes:type>
<itunes:explicit>${show.explicit ? "true" : "false"}</itunes:explicit>
${owner}
${categories}
${show.image_url ? `<itunes:image href="${esc(show.image_url)}"/>` : ""}
<atom:link href="${esc(show.feed_url || `${base}/${encodeURIComponent(show.slug)}/feed.xml`)}" rel="self" type="application/rss+xml"/>
${items}
</channel>
</rss>`;
}
