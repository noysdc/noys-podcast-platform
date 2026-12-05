-- Podcast Platform Podcast RSS — multi-podcast D1 schema
-- One shared database; all analytics and episode identities are scoped by podcast_id.
-- Daily aggregates only. Never store raw IP addresses or listener fingerprints.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS podcasts (
  podcast_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','archived')),
  metadata_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(podcast_id) BETWEEN 1 AND 80),
  CHECK (length(slug) BETWEEN 1 AND 80)
);

CREATE TABLE IF NOT EXISTS episodes (
  podcast_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  guid TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('draft','scheduled','published','archived')),
  published_at TEXT,
  metadata_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (podcast_id, episode_id),
  FOREIGN KEY (podcast_id) REFERENCES podcasts(podcast_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (length(episode_id) BETWEEN 1 AND 100),
  CHECK (length(guid) BETWEEN 1 AND 500)
);
CREATE TRIGGER IF NOT EXISTS episodes_guid_immutable
BEFORE UPDATE OF guid ON episodes WHEN OLD.guid <> NEW.guid
BEGIN SELECT RAISE(ABORT, 'Episode GUID is immutable'); END;
CREATE INDEX IF NOT EXISTS idx_episodes_status_published ON episodes(podcast_id,status,published_at);

CREATE TABLE IF NOT EXISTS daily_episode_stats (
  stat_date TEXT NOT NULL,
  podcast_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  app_key TEXT NOT NULL DEFAULT 'unknown',
  platform_key TEXT NOT NULL DEFAULT 'unknown',
  country_code TEXT NOT NULL DEFAULT 'ZZ',
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  valid_request_count INTEGER NOT NULL DEFAULT 0 CHECK (valid_request_count >= 0),
  range_request_count INTEGER NOT NULL DEFAULT 0 CHECK (range_request_count >= 0),
  head_request_count INTEGER NOT NULL DEFAULT 0 CHECK (head_request_count >= 0),
  response_200_count INTEGER NOT NULL DEFAULT 0 CHECK (response_200_count >= 0),
  response_206_count INTEGER NOT NULL DEFAULT 0 CHECK (response_206_count >= 0),
  response_304_count INTEGER NOT NULL DEFAULT 0 CHECK (response_304_count >= 0),
  error_count INTEGER NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  bot_filtered_count INTEGER NOT NULL DEFAULT 0 CHECK (bot_filtered_count >= 0),
  bytes_reported INTEGER NOT NULL DEFAULT 0 CHECK (bytes_reported >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (stat_date,podcast_id,episode_id,app_key,platform_key,country_code),
  FOREIGN KEY (podcast_id,episode_id) REFERENCES episodes(podcast_id,episode_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (length(stat_date)=10), CHECK (length(app_key) BETWEEN 1 AND 80),
  CHECK (length(platform_key) BETWEEN 1 AND 80), CHECK (length(country_code)=2)
);
CREATE INDEX IF NOT EXISTS idx_daily_episode_stats_date ON daily_episode_stats(podcast_id,stat_date);
CREATE INDEX IF NOT EXISTS idx_daily_episode_stats_episode_date ON daily_episode_stats(podcast_id,episode_id,stat_date);
CREATE INDEX IF NOT EXISTS idx_daily_episode_stats_app_date ON daily_episode_stats(podcast_id,app_key,stat_date);

CREATE TABLE IF NOT EXISTS daily_feed_stats (
  stat_date TEXT NOT NULL,
  podcast_id TEXT NOT NULL,
  app_key TEXT NOT NULL DEFAULT 'unknown',
  platform_key TEXT NOT NULL DEFAULT 'unknown',
  country_code TEXT NOT NULL DEFAULT 'ZZ',
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  conditional_request_count INTEGER NOT NULL DEFAULT 0 CHECK (conditional_request_count >= 0),
  error_count INTEGER NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (stat_date,podcast_id,app_key,platform_key,country_code),
  FOREIGN KEY (podcast_id) REFERENCES podcasts(podcast_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (length(stat_date)=10), CHECK (length(app_key) BETWEEN 1 AND 80),
  CHECK (length(platform_key) BETWEEN 1 AND 80), CHECK (length(country_code)=2)
);
CREATE INDEX IF NOT EXISTS idx_daily_feed_stats_date ON daily_feed_stats(podcast_id,stat_date);

CREATE TABLE IF NOT EXISTS redirects (
  id TEXT PRIMARY KEY,
  podcast_id TEXT,
  source_path TEXT NOT NULL UNIQUE,
  destination_url TEXT NOT NULL,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('audio','episode','feed','shortlink')),
  status_code INTEGER NOT NULL DEFAULT 302 CHECK (status_code IN (301,302)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (podcast_id) REFERENCES podcasts(podcast_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CHECK (substr(source_path,1,1)='/'), CHECK (length(source_path)<=500), CHECK (length(destination_url)<=2048)
);
CREATE INDEX IF NOT EXISTS idx_redirects_active ON redirects(is_active,resource_type,podcast_id);

CREATE TABLE IF NOT EXISTS redirect_audit (
  audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
  redirect_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('created','updated','disabled','enabled','deleted')),
  old_values_json TEXT, new_values_json TEXT, actor TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_redirect_audit_redirect ON redirect_audit(redirect_id,created_at);

CREATE TABLE IF NOT EXISTS system_checks (
  check_id INTEGER PRIMARY KEY AUTOINCREMENT,
  podcast_id TEXT,
  check_type TEXT NOT NULL CHECK (check_type IN ('rss','audio','storage','database')),
  target TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok','warning','error')),
  details TEXT NOT NULL DEFAULT '',
  checked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (podcast_id) REFERENCES podcasts(podcast_id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_system_checks_type_time ON system_checks(podcast_id,check_type,checked_at);
