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
│   └── workflows/           # Tests, publishing, backups, and Worker build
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

## تعداد قسمت‌ها | Episode capacity

در کد فعلی سقف ثابت ۴۵ قسمت تعریف نشده است و عدد ۴۵ محدودیت محصول نیست. تعداد قسمت‌های قابل ارائه در عمل به محدودیت‌های GitHub API، Cloudflare Workers و D1، اندازهٔ مخزن و حجم درخواست‌ها وابسته است. «نامحدود» یعنی نرم‌افزار سهمیهٔ قراردادی یا سقف ثابت ۴۵ قسمتی ندارد؛ نه اینکه ظرفیت زیرساخت بی‌نهایت باشد.

There is no hard-coded 45-episode product cap in the current code. Practical capacity depends on GitHub API, Cloudflare Workers and D1 limits, repository size, and request volume. “Unlimited” means there is no fixed 45-episode or subscription-style quota in the software—not infinite infrastructure capacity.

## مجوز | License

این پروژه تحت مجوز [MIT](LICENSE) منتشر می‌شود. شرایط و هزینه‌های احتمالی سرویس‌های شخص ثالث مانند GitHub و Cloudflare مستقل از مجوز این نرم‌افزار هستند.

Released under the [MIT License](LICENSE). Third-party services such as GitHub and Cloudflare have their own terms, quotas, and possible costs.
