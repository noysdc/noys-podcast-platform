import sqlite3
import unittest
from pathlib import Path


class MultiPodcastMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        migration = Path(__file__).resolve().parents[2] / "migrations" / "0001_initial.sql"
        cls.sql = migration.read_text(encoding="utf-8")
        root = Path(__file__).resolve().parents[2] / "migrations"
        cls.telegram_sql = (root / "0004_telegram_bot.sql").read_text(encoding="utf-8")
        cls.redirect_safety_sql = (root / "0005_redirect_safety.sql").read_text(encoding="utf-8")

    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(self.sql)
        self.db.executescript(self.telegram_sql)
        self.db.executescript(self.redirect_safety_sql)

    def tearDown(self):
        self.db.close()

    def test_two_podcasts_can_have_same_episode_id_without_mixing_stats(self):
        self.db.executemany(
            "INSERT INTO podcasts (podcast_id, slug, title) VALUES (?, ?, ?)",
            [("sample", "sample", "sample"), ("second", "second", "Second show")],
        )
        self.db.executemany(
            "INSERT INTO episodes (podcast_id, episode_id, guid, status) VALUES (?, ?, ?, 'published')",
            [
                ("sample", "episode-001", "urn:sample:episode-001"),
                ("second", "episode-001", "urn:second:episode-001"),
            ],
        )
        self.db.executemany(
            """INSERT INTO daily_episode_stats
               (stat_date, podcast_id, episode_id, app_key, platform_key, country_code, request_count)
               VALUES ('2026-12-04', ?, 'episode-001', 'castbox', 'multi', 'DE', ?)""",
            [("sample", 7), ("second", 3)],
        )
        rows = self.db.execute(
            "SELECT podcast_id, request_count FROM daily_episode_stats ORDER BY podcast_id"
        ).fetchall()
        self.assertEqual(rows, [("sample", 7), ("second", 3)])

    def test_episode_guid_cannot_be_changed_after_registration(self):
        self.db.execute("INSERT INTO podcasts (podcast_id, slug, title) VALUES ('sample', 'sample', 'sample')")
        self.db.execute(
            "INSERT INTO episodes (podcast_id, episode_id, guid, status) VALUES ('sample', 'episode-001', 'urn:sample:one', 'published')"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE episodes SET guid='urn:sample:changed' WHERE podcast_id='sample' AND episode_id='episode-001'"
            )

    def test_analytics_tables_are_podcast_scoped_and_do_not_store_raw_ip(self):
        columns = {
            row[1] for row in self.db.execute("PRAGMA table_info(daily_episode_stats)")
        }
        self.assertIn("podcast_id", columns)
        self.assertNotIn("ip_address", columns)
        self.assertNotIn("listener_fingerprint", columns)


    def test_redirect_rules_must_start_inactive_and_can_be_activated_afterward(self):
        self.db.execute(
            "INSERT INTO redirects(id,source_path,destination_url,resource_type,status_code,is_active) VALUES('r1','/Podcast Platform/feed.xml','https://new.example/feed.xml','feed',301,0)"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO redirects(id,source_path,destination_url,resource_type,status_code,is_active) VALUES('r2','/other/feed.xml','https://new.example/feed.xml','feed',301,1)"
            )
        self.db.execute("UPDATE redirects SET is_active=1 WHERE id='r1'")
        self.assertEqual(self.db.execute("SELECT is_active FROM redirects WHERE id='r1'").fetchone(), (1,))

if __name__ == "__main__":
    unittest.main()


class ExternalPodcastAnalyticsMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2] / "migrations"
        cls.initial_sql = (root / "0001_initial.sql").read_text(encoding="utf-8")
        cls.external_sql = (root / "0002_external_analytics.sql").read_text(encoding="utf-8")
        cls.external_episodes_sql = (root / "0003_external_episodes.sql").read_text(encoding="utf-8")

    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(self.initial_sql)
        self.db.executescript(self.external_sql)
        self.db.executescript(self.external_episodes_sql)

    def tearDown(self):
        self.db.close()

    def test_external_podcasts_and_metrics_are_isolated(self):
        self.db.executemany(
            """INSERT INTO external_podcasts
               (external_podcast_id,title,rss_url,provider_key)
               VALUES (?,?,?,?)""",
            [
                ("external-one", "External One", "https://host.example/one.xml", "unknown"),
                ("external-two", "External Two", "https://host.example/two.xml", "unknown"),
            ],
        )
        self.db.execute(
            """INSERT INTO external_daily_stats
               (external_podcast_id,stat_date,metric_key,metric_value,source_kind,provider_key,quality)
               VALUES ('external-one','2026-12-01','downloads',42,'provider_api','example-host','provider_reported')"""
        )
        rows = self.db.execute(
            "SELECT external_podcast_id,metric_value FROM external_daily_stats"
        ).fetchall()
        self.assertEqual(rows, [("external-one", 42.0)])

    def test_external_metric_requires_known_podcast(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO external_daily_stats
                   (external_podcast_id,stat_date,metric_key,source_kind,provider_key)
                   VALUES ('missing','2026-12-01','downloads','provider_api','example-host')"""
            )

    def test_external_episode_metadata_is_scoped_to_external_podcast(self):
        self.db.execute(
            "INSERT INTO external_podcasts (external_podcast_id,title,rss_url) VALUES ('ext','External','https://feed.example/rss')"
        )
        self.db.execute(
            "INSERT INTO external_episodes (external_episode_id,external_podcast_id,episode_key,guid,title) VALUES ('ep-row','ext','key-1','urn:ep:1','Episode 1')"
        )
        row = self.db.execute("SELECT title FROM external_episodes WHERE external_podcast_id='ext'").fetchone()
        self.assertEqual(row, ("Episode 1",))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO external_episodes (external_episode_id,external_podcast_id,episode_key,guid,title) VALUES ('bad','missing','key','urn:bad','Bad')"
            )

    def test_sync_run_uses_the_cloudflare_applied_column_contract(self):
        self.db.execute(
            "INSERT INTO external_podcasts (external_podcast_id,title,rss_url) VALUES ('ext','External','https://feed.example/rss')"
        )
        self.db.execute(
            "INSERT INTO external_sync_runs (sync_run_id,external_podcast_id,sync_type,status) VALUES ('run-1','ext','rss_metadata','running')"
        )
        row = self.db.execute("SELECT sync_type,status FROM external_sync_runs WHERE sync_run_id='run-1'").fetchone()
        self.assertEqual(row, ("rss_metadata", "running"))

    def test_credentials_are_not_stored_as_plaintext_columns(self):
        columns = {
            row[1] for row in self.db.execute("PRAGMA table_info(external_podcasts)")
        }
        self.assertIn("credential_ref", columns)
        self.assertNotIn("api_key", columns)
        self.assertNotIn("access_token", columns)
        self.assertNotIn("refresh_token", columns)


class FullMigrationSequenceTests(unittest.TestCase):
    def test_all_migrations_apply_in_order_to_a_clean_database(self):
        root = Path(__file__).resolve().parents[2] / "migrations"
        db = sqlite3.connect(":memory:")
        try:
            db.execute("PRAGMA foreign_keys = ON")
            for filename in sorted(root.glob("[0-9][0-9][0-9][0-9]_*.sql")):
                with self.subTest(migration=filename.name):
                    db.executescript(filename.read_text(encoding="utf-8"))
            tables = {
                row[0] for row in db.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                )
            }
            expected = {
                "podcasts", "episodes", "daily_episode_stats", "daily_feed_stats",
                "redirects", "redirect_audit", "system_checks",
                "external_podcasts", "external_daily_stats", "external_sync_runs",
                "external_episodes", "telegram_sessions", "telegram_actions",
            }
            self.assertTrue(expected.issubset(tables))
            db.execute(
                "INSERT INTO podcasts (podcast_id, slug, title) VALUES ('sample-id','sample','Sample')"
            )
            db.execute(
                "INSERT INTO episodes (podcast_id, episode_id, guid, status) VALUES ('sample-id','episode-1','urn:sample:1','published')"
            )
            db.execute(
                "INSERT INTO redirects (id,source_path,destination_url,resource_type,is_active) VALUES ('r1','/sample/feed.xml','https://new.example/feed.xml','feed',0)"
            )
        finally:
            db.close()
