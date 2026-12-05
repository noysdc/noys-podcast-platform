# پلتفرم میزبانی پادکست | Podcast Hosting Platform

**یک پلتفرم متن‌باز برای میزبانی، مدیریت و انتشار پادکست با زیرساختی که خودتان راه‌اندازی و کنترل می‌کنید.**

An open-source podcast hosting platform built on GitHub and Cloudflare. Deploy it in your own accounts and keep control of your podcast metadata, audio delivery, RSS feed, and operational data.

> **وضعیت پروژه: در حال توسعه | Project status: In development**
>
> این پروژه هنوز نسخهٔ پایدار و پشتیبانی‌شدهٔ تجاری نیست. پیش از استفادهٔ عملیاتی، نصب، انتشار، پشتیبان‌گیری و بازیابی را در حساب‌های مستقل آزمایش کنید.
>
> This project is not yet a stable, commercially supported release. Test installation, publishing, backups, and recovery in your own accounts before production use.

## انتخاب زبان | Choose your language

- **[راهنمای کامل فارسی](README.fa.md)** — معرفی، امکانات، معماری، ساختار پوشه‌ها، راه‌اندازی، انتشار قسمت‌ها، RSS، آمار، حریم خصوصی، بکاپ و ربات تلگرام.
- **[Full English documentation](README.en.md)** — overview, features, architecture, repository structure, setup, publishing, RSS, analytics, privacy, backups, and Telegram bot.

## شروع سریع | Quick links

- [راهنمای نصب فارسی](docs/fa/installation.md) · [English installation guide](docs/en/installation.md)
- [انتشار قسمت‌ها](docs/fa/publishing.md) · [Episode publishing](docs/en/publishing.md)
- [معماری و مسیرها](docs/fa/architecture.md) · [Architecture and routes](docs/en/architecture.md)
- [پشتیبان‌گیری و بازیابی](docs/fa/backup.md) · [Backup and recovery](docs/en/backup.md)
- [ربات تلگرام](docs/fa/telegram.md) · [Telegram bot](docs/en/telegram.md)
- [گزارش امنیتی](SECURITY.md) · [مجوز MIT](LICENSE)

## ساختار کلی مخزن | Repository layout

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
│       ├── show.json        # Podcast metadata
│       ├── episodes.json    # Generated episode index
│       ├── feed.xml         # Prebuilt RSS feed
│       └── episodes/        # Episode Markdown source files
└── worker/
    ├── src/                 # Cloudflare Worker source
    ├── test/                # Automated tests
    ├── wrangler.toml        # Deployment configuration
    └── single-file-worker.js
```

## مجوز | License

این پروژه تحت مجوز [MIT](LICENSE) منتشر می‌شود. شرایط و هزینه‌های احتمالی سرویس‌های شخص ثالث مانند GitHub و Cloudflare مستقل از مجوز این نرم‌افزار هستند.

Released under the [MIT License](LICENSE). Third-party services such as GitHub and Cloudflare have their own terms, quotas, and possible costs.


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
