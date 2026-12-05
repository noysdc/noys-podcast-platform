# English documentation

[فارسی](README.fa.md) · [Project home](README.md)

**Creator website:** https://noysdc.ir  
**Podcast on Castbox:** https://castbox.fm/ch/7361321


# Podcast Hosting Platform

**A free and open-source platform for hosting, managing, and publishing podcasts on infrastructure that you deploy and control.**

This project was initiated and designed by **Younes Shojaei**, an Iranian podcaster. It grew out of a practical need: a way to publish episodes, provide standards-based RSS feeds, manage audio delivery, and inspect basic delivery activity without being locked into a paid hosting subscription.

The goal is to let podcasters deploy their own publishing infrastructure using their own accounts and resources, retain control of their data, and use the software without paying a subscription to this project's creator.

> **Project status: In development**
>
> The codebase, repository structure, database migrations, and automated checks are being prepared for independent use. Test installation and recovery in your own separate accounts before production use. This repository is not yet presented as a stable, commercially supported release.

## Table of contents

- [What does it do?](#what-does-it-do)
- [Architecture](#architecture-and-main-components)
- [Features](#features)
- [What is out of scope?](#what-is-out-of-scope)
- [Prerequisites](#prerequisites)
- [Install on your own accounts](#install-on-your-own-accounts)
- [Repository structure](#repository-structure)
- [Publishing an episode](#publishing-an-episode)
- [Public endpoints](#public-endpoints)
- [Analytics and privacy](#analytics-and-privacy)
- [Backups and recovery](#backups-and-recovery)
- [Optional Telegram bot](#optional-telegram-bot)
- [English documentation](#english-documentation)
- [Contributing and security reports](#contributing-and-security-reports)
- [License and creator](#license-and-creator)

## What does it do?

This repository contains the software for a podcast hosting platform. Instead of depending on a closed hosting provider for every show, you can place the code in your own GitHub account, deploy a Cloudflare Worker, and create your own Cloudflare D1 database.

Podcast and episode metadata live in your GitHub repository. A publishing workflow builds the `episodes.json` index and prebuilt `feed.xml`; the Worker serves the finished feed and uses the index for audio routes. Structured operational data and request analytics are stored in D1.

The project is intended for podcasters and teams who want more control over publishing, metadata, and infrastructure and are comfortable configuring and maintaining their own services.

This is deployable software, not a ready-made hosted account. Each operator must create and configure the required services in their own accounts.

## Architecture and main components

| Component | Responsibility |
| --- | --- |
| GitHub Repository | Source code, podcast configuration, episode Markdown files, and workflows |
| GitHub Releases | Current storage location for episode audio files |
| Cloudflare Workers | Serves prebuilt RSS feeds, episode routes, and audio delivery |
| Cloudflare D1 | Stores structured data, request analytics, administrative data, and operational records |
| GitHub Actions | Runs tests, builds the single-file Worker, publishes episodes, and creates database backups |
| Telegram Bot (optional) | Private administrative tools for selected operations and reports |

**Audio storage note:** In the current implementation, audio files are retrieved from GitHub Releases and served through Worker routes. This is a simple starting point, but it should not be treated as equivalent to a dedicated CDN or as an independent guarantee of capacity and availability. Review the limits and terms of the services you choose before scaling up.

## Features

### Multi-podcast management

- Multiple podcasts in one installation, each with its own slug and routes
- Configure title, description, language, author, artwork, categories, and owner information
- Keep each podcast's metadata in its own directory
- Select a primary podcast for the short feed alias

### RSS feeds and episode publishing

- Generate standards-based RSS feeds during publishing and serve the finished feed to podcast apps
- Support common RSS metadata and podcast namespace tags
- Stable routes for each episode and its audio file
- Support full, trailer, and bonus episode types
- Preserve stable episode identifiers to avoid making an existing episode appear new to podcast clients
- Support chapter metadata when chapter information is provided
- Support transcript metadata when a transcript URL and media type are provided
- Draft, scheduled, published, and archived episode states

### Audio delivery

- GET and HEAD request support
- Range request forwarding for playback and seeking
- Preserve upstream response metadata such as Content-Type, Content-Length, and Content-Range when provided by the storage source

### Technical analytics

- Record feed and audio HTTP requests
- Distinguish GET, HEAD, and Range requests
- Record response status and approximate transferred bytes
- Approximate application or platform classification from User-Agent
- Store analytics in Cloudflare D1

**Important analytics limitation:** Request counts are not the same as listeners or confirmed plays. Podcast apps may make multiple requests for feed checks, preloading, downloads, retries, and seeking. The project does not claim to measure unique listeners or listening duration reliably.

### Administration and maintenance

- Service health endpoint
- Scheduled checks for selected feed and audio routes
- Store system-check records in D1
- Feed redirect rules to support migration
- Optional private Telegram administration bot
- SQL backup workflow for D1
- Automated tests and a generated single-file Worker build

### Importing external feed metadata

The current code includes an administrative route for registering and reading metadata from external public RSS feeds. It is intended to ingest public feed metadata and episode listings. It does not transfer ownership of those podcasts, provide access to their private analytics, or retrieve information beyond what their public feeds expose.

## What is out of scope?

The project is intended to remain an independent and straightforward publishing platform. The following are not project goals:

- Dynamic advertising or automatic ad insertion
- Paid subscriptions, paywalls, or paid private feeds
- Charging podcasters a subscription to use this software
- Claiming verified listener counts or listening duration without reliable source data
- Providing ready-made hosting accounts or free infrastructure management by the project creator

The software is released under the MIT License. Third-party services such as GitHub and Cloudflare still have their own accounts, terms, and usage limits. Any costs for those services depend on each operator's account and usage; this project does not guarantee that third-party infrastructure will be free.

## Prerequisites

For an independent installation, you need:

1. A GitHub account and a repository for your code and podcast metadata
2. A Cloudflare account with Workers and D1 access
3. Node.js 22
4. Wrangler 4
5. Basic familiarity with configuring environment variables, secrets, and running setup commands
6. A Telegram bot only if you want to enable Telegram administration

GitHub Actions needs permission to read and update repository files for episode publishing. Automated D1 backups also require a Cloudflare token with the necessary permissions.

## Install on your own accounts

This platform is deployed to GitHub and Cloudflare accounts that you control. Forking creates an independent copy; you then replace the sample configuration with your own podcast details. Anyone who copies the repository may adapt the code, routes, appearance, and features to their needs. The MIT License permits use, modification, and redistribution subject to its terms.

### Prerequisites

- A GitHub account and a Cloudflare account with Workers and D1 access
- Node.js 22 and Wrangler 4
- Git to clone and manage the repository
- A Telegram bot only if you want Telegram administration

### Step 1 — Fork and prepare the repository

1. Click **Fork** on GitHub to create a copy under your account.
2. Clone your fork:

```bash
git clone https://github.com/YOUR-GITHUB-USERNAME/YOUR-REPOSITORY.git
cd YOUR-REPOSITORY
```

3. Open **Actions** in your fork and enable workflows if GitHub prompts you.
4. Copy `podcasts/sample` to a new directory for your show, for example `podcasts/my-show`. The slug may contain lowercase English letters, digits, and hyphens only.
5. Remove the sample directory after creating your own show directory so sample data cannot be mistaken for real episodes.

### Step 2 — Configure your podcast metadata

Edit `podcasts/my-show/show.json` and replace the sample values:

| Field | Purpose |
| --- | --- |
| `podcast_id` | A stable, unique podcast identifier; do not change it after publishing |
| `slug` | Must exactly match the directory name, e.g. `my-show` |
| `title` and `subtitle` | Podcast title and subtitle |
| `description` | Public podcast description |
| `language` | Content language, e.g. `en-US` |
| `author` and `owner_name` | Creator and owner names |
| `owner_email` | Owner email; some directories use it for ownership verification |
| `image_url` | HTTPS URL for square cover artwork |
| `website_url` | Your website or podcast page |
| `category` | A valid podcast directory category |
| `feed_url` | Full RSS feed URL; finalize it after choosing the Worker domain |

Do not casually change `podcast_id` or `slug` after publishing; doing so can affect feed identity and how podcast apps recognize episodes.

### Step 3 — Create a Cloudflare D1 database

From the repository's `worker` directory, log in and create your database:

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create podcast-platform-db
```

The last command prints a unique `database_id`. Keep it; the sample ID in the repository is not valid for your account.

### Step 4 — Configure the Worker and D1 binding

Edit `worker/wrangler.toml` and replace the placeholders:

```toml
[vars]
GITHUB_OWNER = "YOUR_GITHUB_USERNAME"
GITHUB_REPO = "YOUR_REPOSITORY"
GITHUB_BRANCH = "main"
PODCASTS_PATH = "podcasts"
PRIMARY_PODCAST_SLUG = "my-show"
ANALYTICS_TIME_ZONE = "UTC"
PUBLIC_ORIGIN = "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev"

[[d1_databases]]
binding = "DB"
database_name = "podcast-platform-db"
database_id = "YOUR_REAL_D1_DATABASE_ID"
migrations_dir = "../migrations"
```

- `GITHUB_OWNER`: GitHub username or organization that owns the fork
- `GITHUB_REPO`: your fork's repository name
- `PRIMARY_PODCAST_SLUG`: the slug of your primary show
- `PUBLIC_ORIGIN`: Worker domain root only, with no feed path or trailing slash
- `database_id`: the ID Cloudflare returned when you created D1

Then set `feed_url` in your show's `show.json` to the final domain, for example:

```json
"feed_url": "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/my-show/feed.xml"
```

The domain in `feed_url` must match `PUBLIC_ORIGIN`. If you later attach a custom domain, update both values.

### Step 5 — Apply D1 migrations

From the `worker` directory, run:

```bash
npx wrangler d1 migrations apply podcast-platform-db --remote
```

The database name in the command must exactly match `database_name` in your config. Do not run this against an existing database without checking its migration history first.

### Step 6 — Create and configure a GitHub token

The Worker uses the GitHub API to read podcast settings and generated episode indexes. Create a fine-grained personal access token:

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens**
2. Set repository access to **Only select repositories** and select only your fork.
3. Under Repository permissions, grant **Contents: Read-only**.
4. Copy the token; GitHub normally displays its full value only once.

From the `worker` directory, run the following command and enter the token through the secure prompt:

```bash
npx wrangler secret put GITHUB_TOKEN
```

For Telegram administration, create a separate token with only the permissions required by that feature and store it as `GITHUB_WRITE_TOKEN`. See the [installation guide](docs/en/installation.md) for details.

**Never put tokens in `wrangler.toml`, JSON files, source code, or commits.** Use Wrangler Secrets.

### Step 7 — Build the feed and deploy

In your GitHub repository, open **Actions → Build podcast episode indexes → Run workflow** and run it manually once. This workflow generates `episodes.json` and `feed.xml`. Later changes to episode files or `show.json` trigger a rebuild automatically.

Then, from the `worker` directory, run:

```bash
npm test
npx wrangler deploy
```

Cloudflare prints your Worker URL. If you own a custom domain, attach it under **Workers & Pages → Worker → Settings → Domains & Routes**. If the domain changes, update `PUBLIC_ORIGIN` and `feed_url`, then deploy the Worker again.

### Step 8 — Configure optional secrets

Add each secret separately using `npx wrangler secret put NAME`:

| Secret | When needed |
| --- | --- |
| `GITHUB_TOKEN` | Required; read-only GitHub token |
| `GITHUB_WRITE_TOKEN` | For write operations and Telegram administration |
| `TELEGRAM_BOT_TOKEN` | Telegram bot only |
| `TELEGRAM_WEBHOOK_SECRET` | Telegram webhook validation only |
| `TELEGRAM_ADMIN_USER_ID` | Numeric ID of the authorized administrator |
| `TELEGRAM_ADMIN_CHAT_ID` | Numeric ID of the administrator's private chat |
| `EXTERNAL_ADMIN_TOKEN` | Optional; random token of at least 32 bytes for external-feed administration |

Enable external-feed administration only if you need it. Configure a Cloudflare edge rate limit for `/admin/external-podcasts`, and only import URLs from sources you trust. Hostname validation alone cannot guarantee protection against DNS rebinding.

### Step 9 — Verify the installation

After deployment, open these routes:

- `https://YOUR-WORKER/health`: should return `ok`. `configuration_required` means the D1, GitHub, or public-domain configuration is incomplete.
- `https://YOUR-WORKER/my-show/feed.xml`: your podcast RSS feed.
- `https://YOUR-WORKER/my-show/audio/EPISODE-ID`: the audio route after an episode is published.

Also test an audio HEAD request. See the [installation guide](docs/en/installation.md) for further details.

## Repository structure

## Repository structure

```text
.
├── .github/
│   ├── scripts/             # Workflow scripts
│   └── workflows/           # Tests, publishing, backups, index and RSS generation, and Worker build
├── assets/                  # Sample artwork
├── docs/
│   ├── fa/                  # Persian documentation
│   └── en/                  # English documentation
├── migrations/              # D1 database migrations
├── podcasts/
│   └── sample/
│       ├── show.json        # Sample podcast metadata
│       └── episodes/        # Episode Markdown files
└── worker/
    ├── src/                 # Cloudflare Worker source
    ├── test/                # Automated tests
    ├── wrangler.toml        # Deployment configuration
    └── single-file-worker.js
```

### Where is each podcast's data stored?

- Main show metadata: `podcasts/{slug}/show.json`
- Episode metadata: a Markdown file with YAML front matter
- Episode template: `podcasts/{slug}/episodes/_template.md`
- Audio files: currently stored as GitHub Release assets
- Operational and analytics data: Cloudflare D1

## Publish your first episode

Each episode requires a matching audio asset and Markdown file. For this example, the audio filename is `episode-001.mp3` and the podcast slug is `my-show`.

### 1. Create a GitHub Release and upload the audio

1. In your repository, open **Releases → Draft a new release**.
2. Create a unique tag, for example `ep-001`.
3. Upload the audio file using a simple filename such as `episode-001.mp3`.
4. Publish the Release; the audio asset must not remain in a draft release.

### 2. Create the episode Markdown file

Copy `podcasts/my-show/episodes/_template.md` and name the copy exactly `episode-001.md`. Complete its YAML front matter. Minimal example:

```yaml
---
title: "Episode title"
description: |
  Public episode description shown in the RSS feed.
release_tag: "ep-001"
audio_file: "episode-001.mp3"
status: "published"
published_at: ""
episode_number: 1
season_number: 1
episode_type: "full"
explicit: false
tags: []
---
Additional episode notes or show notes
```

Notes:

- The Markdown filename and audio filename, without their extensions, must match exactly.
- `release_tag` must match the GitHub Release tag.
- Valid statuses are `draft`, `scheduled`, `published`, and `archived`.
- For a scheduled release, set `status: "scheduled"` and a future ISO 8601 timestamp in `published_at`, e.g. `2026-12-20T09:00:00Z`.
- If status is `published` and `published_at` is empty, the workflow records the publication time.
- Draft and archived episodes are excluded from the public feed.
- Do not casually change `episode_id` or `guid` after publication.
- Edit YAML carefully; malformed metadata can prevent the feed from being generated.

### 3. Run the publishing workflow

1. Commit and push the Markdown file.
2. In GitHub, open **Actions → Publish podcast episode → Run workflow**.
3. Enter the exact file path in the `markdown_path` input:

```text
podcasts/my-show/episodes/episode-001.md
```

The workflow locates and verifies the Release audio asset, reads its duration and size, writes the episode ID and technical metadata into the Markdown file, rebuilds the episode index and RSS feed, and commits the generated changes to `main`.

### 4. Verify the result

After the workflow succeeds, open your feed:

```text
https://YOUR-WORKER/my-show/feed.xml
```

A short delay may occur because of feed caching. The episode audio route follows this pattern:

```text
https://YOUR-WORKER/my-show/audio/EPISODE-ID
```

Later changes to episode metadata trigger the episode-index workflow automatically. Technical details: [Episode publishing](docs/en/publishing.md).


## Public endpoints

For a podcast with the sample slug `sample`, the main routes are:

| Route | Purpose |
| --- | --- |
| `/sample/feed.xml` | Podcast RSS feed |
| `/sample/audio/{episode-id}` | Episode audio |
| `/sample/e/{episode-id}` | Episode route |
| `/sample/chapters/{episode-id}.json` | Chapter metadata, if available |
| `/feed.xml` | Primary podcast feed alias |
| `/health` | Service health |

Replace `sample` with your own podcast slug. If the Worker domain or feed path changes, update the feed metadata accordingly. See [Architecture and routes](docs/en/architecture.md) for more details.

## Analytics and privacy

Analytics are based on HTTP requests. The project is designed to inspect delivery activity; it should not be used to infer verified listener counts.

The sample configuration disables raw IP storage. Review data and privacy settings against the laws and requirements that apply to your operation. More details: [Analytics](docs/en/analytics.md).

## Limitations and pre-production checklist

This project is under active development and should not be treated as a guaranteed production-ready hosting service without independent testing. Before moving a real show, create a test podcast and verify the following:

- **Provider quotas:** Request, CPU, API, and database limits depend on the current GitHub and Cloudflare plans and terms. Check the providers' current documentation and the actual usage of your installation; there is no single fixed limit for every deployment.
- **Audio storage:** The current implementation stores audio on GitHub Releases. This is not a dedicated podcast CDN and does not guarantee unlimited capacity or bandwidth.
- **Runtime load:** Feed size, episode count, concurrent requests, and Worker operations affect CPU and D1 usage. Test with realistic data and expected traffic.
- **Caching and domains:** Cache API behavior depends on the deployment route and domain. Test feeds and audio from your final public domain.
- **Backup and recovery:** D1 backup artifacts are encrypted and expire after 7 days. Independent recovery has not yet been operationally verified; perform a restore drill and keep an off-platform copy.
- **External feed security:** Configure a Cloudflare edge rate limit for `/admin/external-podcasts`. Hostname checks cannot guarantee protection against every DNS-rebinding scenario; import only trusted sources.
- **Production readiness:** Clean installation, recovery, large audio delivery, and provider quotas must be tested in independent accounts.

## Backups and recovery

The **Backup D1 database** workflow can run manually or on a schedule. It encrypts the SQL export with age before upload; only the `.sql.age` file is stored as a GitHub Actions artifact, which expires after 7 days.

Generate an age key pair, for example:

```bash
age-keygen -o age-identity.txt
age-keygen -y age-identity.txt
```

The second command prints the public recipient. Save that value as the `BACKUP_AGE_RECIPIENT` repository variable. The `age-identity.txt` file is your private key; keep it offline in a secure location and never commit or upload it to GitHub.

Configure the repository variable `D1_DATABASE_NAME`, plus the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

Code and podcast text metadata live in GitHub; a D1 backup does not replace a backup of your GitHub repository. Actions artifacts have limited retention, so download and store backups elsewhere according to your own retention policy.

Test recovery against a new, disposable database first. Full instructions: [Backup and recovery](docs/en/backup.md).

## Optional Telegram bot

The Telegram bot is a private administration interface and is not required for RSS delivery. To enable it, message [@BotFather](https://t.me/BotFather), run `/newbot`, and copy the bot token.

### Configure the administrator

1. Open a private chat with your bot and send `/start`.
2. To retrieve the administrator IDs, temporarily remove any existing webhook first, then open this URL in a browser with your bot token:

```text
https://api.telegram.org/bot<BOT-TOKEN>/getUpdates
```

3. In the response, `message.from.id` is the administrator's user ID and `message.chat.id` is the private chat ID. Save them as `TELEGRAM_ADMIN_USER_ID` and `TELEGRAM_ADMIN_CHAT_ID`.
4. Generate a strong random value for `TELEGRAM_WEBHOOK_SECRET`.
5. Add the secrets to your Worker:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put TELEGRAM_ADMIN_USER_ID
npx wrangler secret put TELEGRAM_ADMIN_CHAT_ID
npx wrangler secret put GITHUB_WRITE_TOKEN
```

### Register the webhook

Register the webhook on your own Worker domain. Replace the domain and secret with your actual values:

```bash
curl -X POST "https://api.telegram.org/bot<BOT-TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://YOUR-WORKER.workers.dev/telegram/webhook","secret_token":"YOUR-WEBHOOK-SECRET","allowed_updates":["message","callback_query"]}'
```

A successful response should include `"ok": true`. Then send `/start` to your bot.

The bot's capabilities depend on the current project version and include selected episode-administration operations and reports. Only the configured administrator and private chat should be authorized. Test webhook handling and access restrictions before production use. More details: [Telegram bot](docs/en/telegram.md).


## English documentation

- [Installation and setup](docs/en/installation.md)
- [Architecture and routes](docs/en/architecture.md)
- [Episode publishing](docs/en/publishing.md)
- [Analytics](docs/en/analytics.md)
- [Backup and recovery](docs/en/backup.md)
- [Telegram bot](docs/en/telegram.md)
- [Security policy](SECURITY.md)

## Contributing and security reports

Suggestions, bug reports, and contributions are welcome. When reporting a bug, include the version, reproduction steps, expected behavior, and actual behavior when possible. Do not include secrets, tokens, private data, or listener information in public issues.

For security vulnerabilities, use the private reporting process described in [SECURITY.md](SECURITY.md). Do not publish exploitable details in a public issue.

## License and creator

This project is released under the [MIT License](LICENSE). You may use, modify, and redistribute the software under the terms of that license. The project license does not make third-party services such as GitHub or Cloudflare free of charge.

**Younes Shojaei**  
Founder & Project Designer | Iranian Podcaster

An independent project to make podcast publishing tools more accessible and give creators more control over their publishing infrastructure.
