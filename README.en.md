# English documentation

[فارسی](README.fa.md) · [Project home](README.md)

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

The complete step-by-step guide is in [Installation (English)](docs/en/installation.md). At a high level:

1. Fork this repository or create an independent copy in your GitHub account.
2. Copy `podcasts/sample` for your show and complete `show.json`.
3. Create a Cloudflare Worker and a D1 database in your own Cloudflare account.
4. Update `GITHUB_OWNER`, `GITHUB_REPO`, `PRIMARY_PODCAST_SLUG`, and `PUBLIC_ORIGIN` in `worker/wrangler.toml`.
5. Replace `database_name` and `database_id` with your own D1 details.
6. Set `feed_url` in `podcasts/{slug}/show.json` to your final feed URL. Its domain must match `PUBLIC_ORIGIN`.
7. Apply database migrations and configure the required secrets.
8. Install dependencies, run tests, and deploy the Worker.
9. Check the health endpoint, RSS feed, and an audio HEAD request.

Basic commands from the `worker` directory:

```bash
npm install
npm test
npx wrangler d1 migrations apply podcast-platform-db --remote
npx wrangler deploy
```

The database name in the migration command must match your actual `database_name` configuration. The sample D1 ID in the config is not valid for your account; replace it with your real database ID.

**Never put tokens, webhook secrets, or private identifiers in repository files.** Use Cloudflare secrets and GitHub Actions secrets for sensitive values.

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

## Publishing an episode

Episode publishing is handled through GitHub Actions:

1. Create an episode Markdown file under `podcasts/{slug}/episodes/`.
2. Complete its YAML front matter using the template, including title, description, identifier, status, audio filename, and release tag.
3. Upload the audio file to a GitHub Release using the exact filename referenced in the metadata.
4. Open Actions and run **Publish podcast episode**, providing the Markdown file path.
5. The publishing script checks the audio asset, filename match, Release information, and audio duration, then writes technical metadata back to the Markdown file.
6. Review the result and set the episode to published or scheduled before committing the final changes.

Draft and archived episodes are excluded from the public feed. Do not change a published episode's stable identifier without a migration plan.

More details: [Episode publishing](docs/en/publishing.md).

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

## Backups and recovery

The **Backup D1 database** workflow can run manually or on a schedule. It exports SQL and stores it as a GitHub Actions artifact. To enable it, configure the repository variable `D1_DATABASE_NAME` and the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

Code and podcast text metadata live in GitHub; a D1 backup does not replace a backup of your GitHub repository. Actions artifacts have limited retention, so download and store backups elsewhere according to your own retention policy.

Test recovery against a new, disposable database first. Full instructions: [Backup and recovery](docs/en/backup.md).

## Optional Telegram bot

The Telegram bot is optional and provides selected administrative operations and reports. To enable it, configure the bot token, webhook secret, and authorized administrator identifiers as secrets. Episode Markdown files in GitHub remain the source of truth for episode metadata.

Setup guide: [Telegram bot](docs/en/telegram.md).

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


## Cloudflare deployment and scheduled operations

The repository includes a GitHub Actions deployment workflow at **Actions → Deploy Podcast Platform to Cloudflare**. Run it manually for the first deployment. After the required repository secrets are configured, changes to Worker source, dependencies, Wrangler configuration, or D1 migrations on `main` deploy automatically. Configure these repository secrets before the first run:

- `CLOUDFLARE_API_TOKEN`: Cloudflare account token with Workers Scripts: Edit, D1: Edit, and Account Settings: Read permissions.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID.
- `PODCAST_GITHUB_READ_TOKEN`: GitHub token with Contents: Read for this private repository.
- `PODCAST_GITHUB_WRITE_TOKEN`: GitHub token with Contents: Read and write, plus Actions: Write (the Telegram admin bot edits Markdown and dispatches the episode-index workflow).
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_USER_ID`, `TELEGRAM_ADMIN_CHAT_ID`, and `TELEGRAM_WEBHOOK_SECRET`: Telegram bot credentials and the private administrator identity.

The first deployment creates the D1 database if it does not exist, saves its ID and the resolved public Worker URL in `worker/wrangler.toml`, applies migrations, deploys the Worker, and registers the Telegram webhook. A custom HTTPS origin can be supplied in the workflow input; otherwise the workflow uses the account's `workers.dev` subdomain.

After deployment, scheduled operations run in UTC:
- Health checks every 6 hours. Telegram receives one alert when a fault begins and one recovery notice when checks pass again; repeated checks do not spam the chat.
- Daily analytics report at 09:00 UTC.
- Weekly analytics report every Monday at 09:15 UTC.

The reports go to the configured private Telegram admin chat. They describe HTTP request metrics, not unique listeners or confirmed full listens.
