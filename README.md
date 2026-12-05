# پلتفرم میزبانی پادکست | Podcast Hosting Platform

**یک نرم‌افزار متن‌باز برای راه‌اندازی زیرساخت مستقل انتشار و میزبانی پادکست؛ با کنترل مستقیم روی داده‌ها، فید RSS و فایل‌های صوتی.**

این پروژه به پادکسترها و تیم‌های فنی کمک می‌کند به‌جای وابستگی کامل به یک سرویس میزبانی بسته، زیرساخت انتشار خودشان را با GitHub و Cloudflare راه‌اندازی کنند. کد، فرادادهٔ پادکست و فایل‌های متنی قسمت‌ها در مخزن GitHub نگهداری می‌شوند؛ فایل‌های صوتی در GitHub Releases قرار می‌گیرند؛ Cloudflare Worker مسیرهای عمومی و فید RSS را ارائه می‌کند و Cloudflare D1 برای داده‌های ساختاریافته و آمار فنی به کار می‌رود.

> **وضعیت پروژه: در حال توسعه**
>
> این مخزن یک نرم‌افزار قابل نصب و خودمیزبانی است، نه یک سرویس میزبانی آماده با حساب‌های از پیش ساخته‌شده. پیش از استفادهٔ عملیاتی، نصب، انتشار، بازیابی نسخهٔ پشتیبان و رفتار پخش فایل‌های بزرگ را در حساب‌های مستقل آزمایش کنید. محدودیت‌ها و شرایط GitHub و Cloudflare نیز مستقل از مجوز این پروژه هستند.

## وب‌سایت و پادکست سازنده

- وب‌سایت: [noysdc.ir](https://noysdc.ir)
- پادکست در Castbox: [castbox.fm/ch/7361321](https://castbox.fm/ch/7361321)

## مستندات کامل

- **[راهنمای جامع فارسی](README.fa.md)** — معرفی، معماری، امکانات، پیش‌نیازها، نصب، تنظیمات، انتشار قسمت، مسیرهای عمومی، آمار، حریم خصوصی، پشتیبان‌گیری و ربات تلگرام.
- **[Full English documentation](README.en.md)** — project overview, architecture, features, prerequisites, installation, configuration, publishing, public routes, analytics, privacy, backups, and Telegram bot.

## این نرم‌افزار چه کاری انجام می‌دهد؟

هر پادکست در پوشهٔ مستقل خود تعریف می‌شود. اطلاعات برنامه در `show.json` و اطلاعات هر قسمت در یک فایل Markdown با فرادادهٔ YAML قرار می‌گیرد. فایل صوتی به‌عنوان Asset در یک GitHub Release ذخیره می‌شود. گردش‌کار انتشار، اطلاعات قسمت و فایل صوتی را اعتبارسنجی می‌کند و خروجی‌های آمادهٔ فید و فهرست قسمت‌ها را می‌سازد. سپس Worker این خروجی‌ها و مسیرهای پایدار صوتی را در اختیار اپلیکیشن‌های پادکست قرار می‌دهد.

یک نصب می‌تواند چند پادکست مستقل را میزبانی کند؛ هرکدام شناسه، تنظیمات، قسمت‌ها و فید مخصوص خود را دارند. یک پادکست نیز به‌عنوان پادکست اصلی انتخاب می‌شود تا مسیر سازگاری کوتاه `/feed.xml` به آن اشاره کند.

## معماری در یک نگاه

| جزء | مسئولیت |
| --- | --- |
| GitHub Repository | نگهداری کد، تنظیمات برنامه‌ها، Markdown قسمت‌ها و گردش‌کارها |
| GitHub Releases | ذخیرهٔ فایل‌های صوتی منتشرشده |
| GitHub Actions | اعتبارسنجی و انتشار قسمت‌ها، ساخت فهرست و RSS، اجرای آزمون‌ها و تهیهٔ نسخهٔ پشتیبان |
| Cloudflare Workers | ارائهٔ فید، مسیر پایدار قسمت و پروکسی فایل صوتی با پشتیبانی از Range |
| Cloudflare D1 | داده‌های ساختاریافته، آمار درخواست‌ها، وضعیت بررسی سرویس و سوابق مدیریتی |
| Telegram Bot (اختیاری) | رابط مدیریتی خصوصی برای عملیات منتخب |

## قابلیت‌های اصلی

- **چند پادکست در یک نصب:** جداسازی تنظیمات، فید و قسمت‌ها بر اساس شناسهٔ هر پادکست.
- **انتشار مبتنی بر Markdown:** نگهداری متن و فرادادهٔ قسمت در فایل‌های قابل‌ردیابی و قابل‌ویرایش.
- **RSS آماده:** تولید فایل فید و فهرست قسمت‌ها در گردش‌کار انتشار، به‌جای بازسازی کامل فید در هر درخواست.
- **آدرس پایدار صوت:** مسیر مستقل برای هر قسمت، همراه با پشتیبانی از درخواست‌های `GET`، `HEAD` و `Range`.
- **فرادادهٔ پادکست:** عنوان، توضیحات، تصویر، زبان، دسته‌بندی، فصل، شمارهٔ قسمت، رونوشت و فصل‌بندی صوتی در صورت تعریف.
- **آمار فنی:** شمارش درخواست‌های فید و صوت و تفکیک برخی ویژگی‌های درخواست؛ این اعداد معادل شنوندهٔ یکتا یا پخش تأییدشده نیستند.
- **پایش و نگهداری:** مسیر Health، بررسی دوره‌ای فید و فایل صوتی، گزارش وضعیت و گردش‌کار پشتیبان‌گیری.
- **ابزار تلگرام اختیاری:** عملیات مدیریتی منتخب بدون نیاز به داشبورد وب.

## چه چیزهایی هدف این پروژه نیست؟

این پروژه عمداً بر میزبانی و انتشار مستقل تمرکز دارد و در حال حاضر شامل تبلیغات پویا یا تزریق آگهی، اشتراک پولی، دیوار پرداخت، فید پولی خصوصی یا داشبورد وب عمومی نیست. همچنین آمار سمت میزبان را به‌عنوان تعداد قطعی شنونده یا مدت واقعی گوش‌دادن معرفی نمی‌کند.

## ساختار مخزن

ساختار زیر نمای کلی اجزای اصلی است؛ برای فهرست دقیق‌تر فایل‌ها و مسئولیت هر بخش، به راهنمای فارسی یا انگلیسی مراجعه کنید.

```text
.
├── .github/
│   ├── scripts/                 # اسکریپت‌های مورد استفاده در گردش‌کارها
│   └── workflows/               # آزمون، انتشار، ساخت RSS و Worker، پشتیبان‌گیری
├── assets/                      # تصاویر و فایل‌های نمونه
├── docs/
│   ├── fa/                      # مستندات فارسی
│   └── en/                      # مستندات انگلیسی
├── migrations/                  # مهاجرت‌های پایگاه داده Cloudflare D1
├── podcasts/
│   └── sample/
│       ├── show.json            # تنظیمات و فرادادهٔ پادکست نمونه
│       ├── episodes.json        # فهرست تولیدشدهٔ قسمت‌ها
│       ├── feed.xml             # فید RSS تولیدشده
│       └── episodes/
│           ├── _template.md     # الگوی نوشتن قسمت
│           └── *.md             # فراداده و محتوای قسمت‌ها
└── worker/
    ├── src/                     # کد Cloudflare Worker
    ├── test/                    # آزمون‌های خودکار
    ├── wrangler.toml            # تنظیمات Wrangler و اتصال D1
    └── single-file-worker.js    # خروجی مستقل ساخته‌شده
```

## راه‌اندازی و استفاده

این پروژه برای نصب در حساب‌های خودتان طراحی شده است. راه‌اندازی کامل به ساخت یا Fork مخزن، ایجاد Worker و D1 در Cloudflare، تنظیم شناسه‌ها و متغیرهای محیطی، اجرای مهاجرت‌ها، افزودن Secretها و اجرای آزمون‌ها نیاز دارد.

مراحل و فرمان‌ها را از روی راهنمای نصب دنبال کنید؛ مقادیر نمونه مانند شناسهٔ D1 یا دامنهٔ Worker را نباید بدون جایگزینی در حساب خودتان استفاده کنید.

- [راهنمای نصب فارسی](docs/fa/installation.md)
- [English installation guide](docs/en/installation.md)
- [راهنمای معماری](docs/fa/architecture.md)
- [انتشار قسمت‌ها](docs/fa/publishing.md)
- [پشتیبان‌گیری و بازیابی](docs/fa/backup.md)
- [ربات تلگرام](docs/fa/telegram.md)

## مسیرهای عمومی

الگوی مسیرهای اصلی به این شکل است:

| مسیر | کاربرد |
| --- | --- |
| `/{podcast-slug}/feed.xml` | فید RSS یک پادکست |
| `/{podcast-slug}/audio/{episode-id}` | فایل صوتی قسمت |
| `/{podcast-slug}/e/{episode-id}` | مسیر پایدار صفحه/هدایت قسمت |
| `/{podcast-slug}/chapters/{episode-id}.json` | اطلاعات فصل‌بندی Podcasting 2.0، در صورت تعریف |
| `/feed.xml` | مسیر سازگاری برای پادکست اصلی |
| `/health` | بررسی وضعیت سرویس |

جزئیات پاسخ‌ها، تنظیمات و محدودیت‌ها در مستندات معماری آمده است.

## آمار، حریم خصوصی و محدودیت‌ها

آمار این پروژه بر پایهٔ درخواست‌های HTTP ثبت‌شده در Worker است. اپلیکیشن‌های پادکست ممکن است برای بررسی فید، پیش‌بارگذاری، دانلود، درخواست‌های Range یا تلاش مجدد چندین درخواست ایجاد کنند. بنابراین تعداد درخواست‌ها نباید معادل تعداد افراد شنونده یا تعداد پخش کامل در نظر گرفته شود.

پروژه برای تحلیل درخواست‌ها به ذخیرهٔ اثرانگشت شنونده یا نگهداری IP خام متکی نیست. با این حال، اپراتور هر نصب مسئول بررسی تنظیمات، سیاست حریم خصوصی، دورهٔ نگهداری داده‌ها و الزامات قانونی محل فعالیت خود است.

## مشارکت، گزارش مشکل و امنیت

پیشنهادها، گزارش خطا و مشارکت در توسعه استقبال می‌شوند. هنگام ثبت مشکل، نسخه یا commit، مراحل بازتولید، رفتار مورد انتظار و رفتار واقعی را بنویسید. هیچ توکن، کلید، نشانی خصوصی یا دادهٔ شنونده را در Issue عمومی قرار ندهید.

برای گزارش آسیب‌پذیری امنیتی، از روند خصوصی معرفی‌شده در [SECURITY.md](SECURITY.md) استفاده کنید و جزئیات قابل‌سوءاستفاده را در Issue عمومی منتشر نکنید.

## مجوز

این نرم‌افزار تحت [مجوز MIT](LICENSE) منتشر می‌شود. مجوز نرم‌افزار به‌معنی رایگان بودن، حذف محدودیت یا تغییر شرایط سرویس‌های شخص ثالث مانند GitHub و Cloudflare نیست.

---

**طراحی و آغاز پروژه: Younes Shojaei**  
NOYS — ابزارهای مستقل برای تولید و انتشار پادکست

---

# English

**An open-source, self-hosted podcast publishing and hosting platform built with GitHub and Cloudflare.**

The project is designed for podcasters and technical teams who want direct control over podcast metadata, RSS feeds, audio delivery, and operational data instead of relying entirely on a closed hosting provider.

> **Project status: In development**
>
> This repository contains software to install and operate in your own accounts. It is not a ready-made hosting service. Before production use, independently test installation, publishing, audio delivery at realistic file sizes, backup restoration, and the limits and terms of GitHub and Cloudflare.

## What it does

Each podcast lives in its own directory. Show details are stored in `show.json`; episode metadata and text are stored as Markdown files with YAML front matter. Audio files are attached to GitHub Releases. GitHub Actions validates publishing input and builds the episode index and RSS feed. A Cloudflare Worker serves public feeds and stable audio routes, while Cloudflare D1 stores structured operational data and request analytics.

One installation can serve multiple podcasts, each with its own identity, configuration, episodes, and RSS feed.

## Main components

| Component | Responsibility |
| --- | --- |
| GitHub Repository | Source code, show configuration, episode Markdown, and workflows |
| GitHub Releases | Published audio assets |
| GitHub Actions | Tests, episode publishing, RSS/index generation, standalone Worker build, and encrypted D1 backups |
| Cloudflare Workers | RSS delivery, stable episode routes, and byte-range audio proxying |
| Cloudflare D1 | Structured data, request analytics, monitoring, and selected administrative records |
| Telegram Bot (optional) | Private administrative operations |

## Main features

- Multi-podcast support in one installation
- Markdown-based episode metadata and publishing workflow
- Pre-generated RSS feeds and episode indexes
- Stable audio URLs with `GET`, `HEAD`, and byte-range request support
- Podcast metadata, chapters, and transcript references when provided
- Request analytics that are **not** presented as unique listeners or verified plays
- Health checks, scheduled monitoring, and an optional Telegram administration bot
- Encrypted D1 backup artifacts using age

## What it does not aim to provide

The project does not currently provide dynamic ad insertion, paid subscriptions, paywalls, private paid feeds, a public hosting dashboard, or guaranteed listener and listening-time measurement.

## Documentation

- [Full English guide](README.en.md)
- [Persian guide](README.fa.md)
- [English installation](docs/en/installation.md) · [Architecture](docs/en/architecture.md)
- [Publishing episodes](docs/en/publishing.md) · [Backup and recovery](docs/en/backup.md)
- [Telegram administration](docs/en/telegram.md) · [Security policy](SECURITY.md)

## Quick setup overview

Create or fork the repository, configure your own Cloudflare Worker and D1 database, update the sample podcast configuration and Worker settings, apply the D1 migrations, and add required credentials as GitHub Actions or Cloudflare secrets. Follow the installation guide for exact commands. Never deploy with the sample IDs, domains, or placeholder values unchanged.

## Privacy and security

The project does not rely on storing raw listener IP addresses or listener fingerprints for its request analytics. Each operator remains responsible for their own privacy notice, data-retention settings, credentials, and legal obligations. The external RSS import endpoint is an administrative feature: keep its bearer token secret and only import feed URLs you trust.

Do not put credentials, private URLs, or listener data in public issues. Report suspected vulnerabilities privately using the process in [SECURITY.md](SECURITY.md). The project has not yet been independently validated for production deployment.

## License

Released under the [MIT License](LICENSE). The license does not change the terms, quotas, or service limits imposed by GitHub, Cloudflare, or other third parties.

**Designed and initiated by Younes Shojaei — NOYS**
