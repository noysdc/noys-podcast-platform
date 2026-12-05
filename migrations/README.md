# Database migrations

One shared Cloudflare D1 database is used for all podcasts. Do not recreate it when applying a new migration.

## Migration history
- `0001_initial.sql`: podcast registry, episode registry, daily analytics, redirect tables/audit history, and health-check table.
- `0002_external_analytics.sql`: external provider metadata and provider-reported metrics.
- `0003_external_episodes.sql`: external RSS episode metadata.
- `0004_telegram_bot.sql`: private Telegram sessions and expiring action references.
- `0005_redirect_safety.sql`: requires every new redirect row to start inactive and adds audit indexing.

## Current deployment step
Apply only the unapplied `0005_redirect_safety.sql` to the existing database `Podcast Platform-podcast-rss-db`. Migrations `0001`–`0004` were previously applied by the owner. Verify that `redirects_must_start_inactive` appears in `sqlite_schema` before using the Telegram redirect manager.

## Data principles
- GitHub Markdown and each `show.json` remain the content source of truth.
- Every analytics key includes `podcast_id`; one show's counts cannot be mixed with another's.
- GUIDs are globally unique and immutable.
- Daily aggregates only; raw IP addresses and listener fingerprints are not stored.
- New redirect rows must start inactive. Activation is an explicit, audited update after Telegram confirmation.
- Requests and reported bytes are not confirmed plays or listeners.
