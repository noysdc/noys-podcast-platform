import test from "node:test";
import assert from "node:assert/strict";
import { analyticsDateRange, formatAnalyticsMessage, loadAnalytics, parseEpisodeStatsCallback } from "../src/telegram.js";

test("analytics date ranges include today and the requested number of calendar days", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");
  assert.deepEqual(analyticsDateRange(1, "UTC", now), {
    start: "2026-12-05", end: "2026-12-05", days: 1
  });
  assert.deepEqual(analyticsDateRange(7, "UTC", now), {
    start: "2026-11-29", end: "2026-12-05", days: 7
  });
  assert.deepEqual(analyticsDateRange(30, "UTC", now), {
    start: "2026-11-06", end: "2026-12-05", days: 30
  });
});

test("analytics query is scoped to the requested podcast and date range", async () => {
  const calls = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ sql, values, method: "first" });
              if (sql.includes("FROM podcasts")) return { podcast_id: "Podcast Platform-id", title: "Podcast Platform" };
              if (sql.includes("FROM daily_episode_stats")) return {
                requests: 12, valid_requests: 10, range_requests: 4, head_requests: 1,
                errors: 1, bots: 2, bytes: 2048
              };
              return { requests: 8, errors: 0 };
            },
            async all() {
              calls.push({ sql, values, method: "all" });
              if (sql.includes("GROUP BY app_key")) return { results: [{ app_key: "castbox", requests: 7 }] };
              if (sql.includes("GROUP BY country_code")) return { results: [{ country_code: "DE", requests: 7 }] };
              if (sql.includes("GROUP BY stat_date")) return { results: [{ stat_date: "2026-12-01", requests: 3 }, { stat_date: "2026-12-02", requests: 7 }] };
              return { results: [{ episode_id: "ep-01", requests: 7, range_requests: 3 }] };
            }
          };
        }
      };
    }
  };
  const report = await loadAnalytics({ DB, ANALYTICS_TIME_ZONE: "UTC" }, "Podcast Platform", 7, new Date("2026-12-05T10:00:00Z"));
  assert.equal(report.found, true);
  assert.equal(report.podcast.podcast_id, "Podcast Platform-id");
  assert.equal(report.audio.valid_requests, 10);
  assert.equal(report.feed.requests, 8);
  assert.equal(report.apps[0].app_key, "castbox");
  assert.equal(report.countries[0].country_code, "DE");
  assert.equal(report.daily.length, 2);
  assert.equal(report.episodes[0].episode_id, "ep-01");
  assert.equal(calls.length, 7);
  for (const call of calls.slice(1)) {
    assert.deepEqual(call.values, ["Podcast Platform-id", "2026-11-29", "2026-12-05"]);
  }
});

test("analytics report labels HTTP requests accurately and never calls them listeners", () => {
  const message = formatAnalyticsMessage({
    found: true,
    range: { start: "2026-11-29", end: "2026-12-05" },
    podcast: { title: "Podcast Platform" },
    audio: { requests: 12, valid_requests: 10, range_requests: 4, head_requests: 1, errors: 1, bots: 2, bytes: 2048 },
    feed: { requests: 8, errors: 0 },
    apps: [{ app_key: "castbox", requests: 7 }],
    countries: [{ country_code: "DE", requests: 7 }],
    daily: [{ stat_date: "2026-12-01", requests: 3 }, { stat_date: "2026-12-02", requests: 7 }],
    episodes: [{ episode_id: "ep-01", requests: 7, range_requests: 3 }]
  }, 7);
  assert.match(message, /درخواست صوتی غیررباتی موفق/);
  assert.match(message, /Castbox/);
  assert.match(message, /DE/);
  assert.match(message, /روند روزانه/);
  assert.match(message, /اپیزودهای پربازدیدتر/);
  assert.match(message, /Range/);
  assert.match(message, /زمان گوش‌دادن را نشان نمی‌دهد/);
});

test("episode analytics callbacks safely parse index and period", () => {
  assert.deepEqual(parseEpisodeStatsCallback("stats:ep:3:30"), { index: 3, days: 30 });
  assert.deepEqual(parseEpisodeStatsCallback("stats:ep:0:7"), { index: 0, days: 7 });
  assert.equal(parseEpisodeStatsCallback("stats:ep:x:7"), null);
  assert.equal(parseEpisodeStatsCallback("stats:ep:2:90"), null);
});
