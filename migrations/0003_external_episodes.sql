-- External podcast episode metadata. Audio is never fetched or proxied.
CREATE TABLE IF NOT EXISTS external_episodes (
  external_episode_id TEXT PRIMARY KEY,
  external_podcast_id TEXT NOT NULL,
  episode_key TEXT NOT NULL,
  guid TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  link_url TEXT,
  enclosure_url TEXT,
  published_at TEXT,
  duration_seconds INTEGER,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(external_podcast_id,guid),
  FOREIGN KEY (external_podcast_id) REFERENCES external_podcasts(external_podcast_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_external_episodes_podcast_date
ON external_episodes(external_podcast_id,published_at);
CREATE INDEX IF NOT EXISTS idx_external_episodes_key
ON external_episodes(external_podcast_id,episode_key);
