-- Podcast Platform Podcast Platform — external podcast analytics
-- External podcasts are read-only analytics sources. Audio is never proxied or hosted here.
-- Provider credentials must NEVER be stored in D1 or committed to Git.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS external_podcasts (
  external_podcast_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  rss_url TEXT NOT NULL UNIQUE,
  provider_key TEXT NOT NULL DEFAULT 'unknown',
  provider_podcast_ref TEXT,
  status TEXT NOT NULL DEFAULT 'rss_only'
    CHECK (status IN ('rss_only','api_pending','api_connected','sync_error','paused')),
  auth_status TEXT NOT NULL DEFAULT 'not_required'
    CHECK (auth_status IN ('not_required','pending','connected','expired','error')),
  credential_ref TEXT,
  last_rss_sync_at TEXT,
  last_analytics_sync_at TEXT,
  last_sync_error TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(external_podcast_id) BETWEEN 1 AND 100),
  CHECK (length(title) BETWEEN 1 AND 300),
  CHECK (length(rss_url) BETWEEN 8 AND 2048),
  CHECK (length(provider_key) BETWEEN 1 AND 80)
);

CREATE TABLE IF NOT EXISTS external_daily_stats (
  external_podcast_id TEXT NOT NULL,
  stat_date TEXT NOT NULL,
  episode_key TEXT NOT NULL DEFAULT '',
  episode_guid TEXT,
  episode_title TEXT,
  metric_key TEXT NOT NULL,
  metric_value REAL NOT NULL,
  metric_unit TEXT NOT NULL DEFAULT 'count',
  source_kind TEXT NOT NULL
    CHECK (source_kind IN ('provider_api','csv_import','rss_metadata')),
  provider_key TEXT NOT NULL DEFAULT 'unknown',
  quality TEXT NOT NULL
    CHECK (quality IN ('provider_reported','estimated','metadata_only')),
  dimensions_json TEXT NOT NULL DEFAULT '{}',
  imported_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (
    external_podcast_id,
    stat_date,
    episode_key,
    metric_key,
    source_kind,
    provider_key,
    dimensions_json
  ),
  FOREIGN KEY (external_podcast_id)
    REFERENCES external_podcasts(external_podcast_id)
    ON DELETE CASCADE,
  CHECK (length(stat_date) = 10),
  CHECK (length(metric_key) BETWEEN 1 AND 100)
);

CREATE INDEX IF NOT EXISTS idx_external_stats_date
ON external_daily_stats(stat_date);

CREATE INDEX IF NOT EXISTS idx_external_stats_podcast_date
ON external_daily_stats(external_podcast_id, stat_date);

CREATE INDEX IF NOT EXISTS idx_external_stats_episode
ON external_daily_stats(external_podcast_id, episode_key);

CREATE TABLE IF NOT EXISTS external_sync_runs (
  sync_run_id TEXT PRIMARY KEY,
  external_podcast_id TEXT NOT NULL,
  sync_type TEXT NOT NULL
    CHECK (sync_type IN ('rss_metadata','analytics_api','csv_import')),
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running','success','partial','failed')),
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  finished_at TEXT,
  records_processed INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (external_podcast_id)
    REFERENCES external_podcasts(external_podcast_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_external_sync_podcast
ON external_sync_runs(external_podcast_id, started_at);

CREATE INDEX IF NOT EXISTS idx_external_sync_status
ON external_sync_runs(status, started_at);
