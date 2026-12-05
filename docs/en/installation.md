# Install on your own hosting

This guide describes the initial setup. A clean installation and recovery must be tested on accounts unrelated to the original development environment before production use.

## Prerequisites

- A GitHub account and an independent repository for code and podcast data
- A Cloudflare account with Workers and D1 access
- Node.js 22
- Wrangler 4
- A Telegram bot, only if Telegram administration is enabled

## 1. Prepare the repository

1. Fork the repository or create an independent copy in your GitHub account.
2. Copy `podcasts/sample` for your show.
3. Complete your podcast metadata in `show.json`.
4. Update `GITHUB_OWNER`, `GITHUB_REPO`, `PRIMARY_PODCAST_SLUG`, and `PUBLIC_ORIGIN` in `worker/wrangler.toml`.

## 2. Create the database

Create a Cloudflare D1 database. Put its name and ID in the `d1_databases` section of `worker/wrangler.toml`. The `database_name` value must match the actual database name.

## 3. Apply migrations

From the `worker` directory, apply all five files in order to a new database:

```bash
npx wrangler d1 execute podcast-platform-db --remote --file ../migrations/0001_initial.sql
npx wrangler d1 execute podcast-platform-db --remote --file ../migrations/0002_external_analytics.sql
npx wrangler d1 execute podcast-platform-db --remote --file ../migrations/0003_external_episodes.sql
npx wrangler d1 execute podcast-platform-db --remote --file ../migrations/0004_telegram_bot.sql
npx wrangler d1 execute podcast-platform-db --remote --file ../migrations/0005_redirect_safety.sql
```

Replace `podcast-platform-db` with your actual `database_name`. Run each migration only once. For an existing database, first verify which migrations have already been applied.

## 4. Configure Worker secrets

From the `worker` directory, add credentials using:

```bash
npx wrangler secret put GITHUB_TOKEN
```

For a private repository, the minimum required token is `GITHUB_TOKEN` with read-only Contents access. This token may not be required for a public repository.

Optional secrets:

- `GITHUB_WRITE_TOKEN`: repository-scoped write access for Telegram administration features
- `TELEGRAM_BOT_TOKEN`: Telegram bot token
- `TELEGRAM_WEBHOOK_SECRET`: random webhook secret
- `TELEGRAM_ADMIN_USER_ID` and `TELEGRAM_ADMIN_CHAT_ID`: authorized administrator identifiers
- `EXTERNAL_ADMIN_TOKEN`: access token for external-feed administration routes

Run `npx wrangler secret put NAME` for each secret and enter its value through the secure prompt. Never commit secrets to the repository.

## 5. Configure GitHub Actions backups

In the repository settings:

- Add a repository variable named `D1_DATABASE_NAME` containing the database name.
- Add a secret named `CLOUDFLARE_API_TOKEN` with the permissions required to read and export D1.
- Add a secret named `CLOUDFLARE_ACCOUNT_ID`.

## 6. Test and deploy

```bash
cd worker
npm install
npm test
npx wrangler deploy
```

After deployment, check `/health`, the RSS feed, and an audio HEAD request.

## Status warning

This guide has not yet been validated end to end on independent accounts. Backup, recovery, access security, Telegram webhooks, and audio delivery must be tested before production use.
