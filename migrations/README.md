# Database migrations

The project uses one Cloudflare D1 database for all podcasts in a deployment. Create the database once, then apply every migration in numerical order.

## Migration history

- `0001_initial.sql`: podcast registry, episode registry, daily analytics, redirects, redirect audit history, and health-check records.
- `0002_external_analytics.sql`: external provider metadata and provider-reported metrics.
- `0003_external_episodes.sql`: external RSS episode metadata.
- `0004_telegram_bot.sql`: private Telegram sessions and expiring action references.
- `0005_redirect_safety.sql`: requires new redirect rows to start inactive and adds audit indexing.

## First installation

Apply migrations `0001` through `0005` in order to the newly created D1 database. Do not skip earlier migrations.

## Updating an existing installation

Before applying an update, check which migrations have already been applied. Apply only the remaining files, in numerical order. Never run an already-applied migration again unless it is explicitly documented as safe to repeat.

## Data principles

- GitHub Markdown and each `show.json` remain the content source of truth.
- Every analytics key includes `podcast_id`; one show's counts cannot be mixed with another's.
- GUIDs are globally unique and immutable.
- Daily aggregates only; raw IP addresses and listener fingerprints are not stored.
- New redirect rows must start inactive. Activation is an explicit, audited update after Telegram confirmation.
- Requests and reported bytes are not confirmed plays or listeners.

The migration sequence and recovery process must be validated on a clean D1 database before the project is considered production-ready.
