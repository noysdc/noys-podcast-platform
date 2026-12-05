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
3. Complete your podcast metadata in `show.json`. In particular, `feed_url` must contain the full RSS feed URL on your final Worker domain.
4. Update `GITHUB_OWNER`, `GITHUB_REPO`, `PRIMARY_PODCAST_SLUG`, and `PUBLIC_ORIGIN` in `worker/wrangler.toml`. `PUBLIC_ORIGIN` is the domain root only, for example `https://your-worker.your-subdomain.workers.dev`.
5. Set `feed_url` in `podcasts/{slug}/show.json` to `https://your-worker.your-subdomain.workers.dev/{slug}/feed.xml`. Its domain must match `PUBLIC_ORIGIN`. Do not leave any sample placeholder such as `YOUR-WORKER` in place.

## 2. Create the database

Create a Cloudflare D1 database. Put its name and ID in the `d1_databases` section of `worker/wrangler.toml`. The `database_name` value must match the actual database name.

## 3. Apply migrations

From the `worker` directory, run this command against a new database:

```bash
npx wrangler d1 migrations apply podcast-platform-db --remote
```

The `podcast-platform-db` name must match `database_name` in the config file. Wrangler applies migration files in order from the configured `migrations_dir` and records which migrations have run. Do not run this against an existing database without first checking its migration history.

## 4. Configure Worker secrets

From the `worker` directory, add credentials using:

```bash
npx wrangler secret put GITHUB_TOKEN
```

`GITHUB_TOKEN` is required for reliable reads of podcast settings and generated episode indexes. Create a fine-grained personal access token scoped to this repository with **Contents: Read-only** permission, then save it as a Worker secret.

Optional secrets:

- `GITHUB_WRITE_TOKEN`: a token scoped to this repository with **Contents: Read and write** and **Actions: Read and write** permissions; used by Telegram administration and to trigger feed rebuilds
- `TELEGRAM_BOT_TOKEN`: Telegram bot token
- `TELEGRAM_WEBHOOK_SECRET`: random webhook secret
- `TELEGRAM_ADMIN_USER_ID` and `TELEGRAM_ADMIN_CHAT_ID`: authorized administrator identifiers
- `EXTERNAL_ADMIN_TOKEN`: a random secret of at least 32 bytes for external-feed administration. Only import feeds from sources you trust, and configure an edge rate limit for this route in Cloudflare.

Run `npx wrangler secret put NAME` for each secret and enter its value through the secure prompt. Never commit secrets to the repository.

After configuring `show.json` and the Worker secrets, open **Actions** and manually run **Build podcast episode indexes** once. It creates `episodes.json` and `feed.xml`. Later changes to episode Markdown files or `show.json` rebuild these files automatically.

### Register the Telegram webhook

1. Open a private chat with your bot and send `/start`.
2. Before setting the webhook, use the Bot API `getUpdates` response to find `message.from.id` and `message.chat.id`, then set `TELEGRAM_ADMIN_USER_ID` and `TELEGRAM_ADMIN_CHAT_ID`. If a webhook is already active, temporarily delete it first so `getUpdates` can be used.
3. Set a strong random value for `TELEGRAM_WEBHOOK_SECRET`.
4. Register the webhook at your Worker URL:

```bash
curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://YOUR-WORKER.workers.dev/telegram/webhook","secret_token":"YOUR_WEBHOOK_SECRET","allowed_updates":["message","callback_query"]}'
```

The URL and secret must exactly match the Worker configuration.

## 5. Configure GitHub Actions backups

In the repository settings:

- Add a repository variable named `D1_DATABASE_NAME` containing the database name.
- Generate an age key pair and save its public recipient as the `BACKUP_AGE_RECIPIENT` repository variable. Keep the private identity offline and secure; never upload it to GitHub.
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
