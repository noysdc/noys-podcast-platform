# راه‌اندازی روی هاست خودتان

این راهنما مراحل پایهٔ نصب را توضیح می‌دهد. پیش از استفادهٔ عملیاتی، نصب مستقل و بازیابی باید روی حساب‌هایی جدا از محیط سازنده آزمایش شوند.

## پیش‌نیازها

- حساب GitHub و یک مخزن مستقل برای کد و اطلاعات پادکست
- حساب Cloudflare با دسترسی Workers و D1
- Node.js نسخهٔ ۲۲
- Wrangler نسخهٔ ۴
- یک ربات تلگرام، فقط در صورت فعال‌سازی مدیریت تلگرام

## ۱. آماده‌سازی مخزن

1. مخزن را در حساب GitHub خودتان Fork کنید یا یک کپی مستقل بسازید.
2. پوشهٔ `podcasts/sample` را برای پادکست خودتان کپی کنید.
3. فایل `show.json` را با اطلاعات پادکست خودتان تکمیل کنید؛ به‌ویژه مقدار `feed_url` باید آدرس کامل فید روی دامنهٔ نهایی Worker باشد.
4. مقدارهای `GITHUB_OWNER`، `GITHUB_REPO`، `PRIMARY_PODCAST_SLUG` و `PUBLIC_ORIGIN` را در `worker/wrangler.toml` تغییر دهید. مقدار `PUBLIC_ORIGIN` فقط ریشهٔ دامنه است؛ برای نمونه `https://your-worker.your-subdomain.workers.dev`.
5. مقدار `feed_url` در `podcasts/{slug}/show.json` را به شکل `https://your-worker.your-subdomain.workers.dev/{slug}/feed.xml` تنظیم کنید. دامنهٔ آن باید با `PUBLIC_ORIGIN` یکسان باشد. هیچ‌کدام از مقدارهای نمونه مانند `YOUR-WORKER` را باقی نگذارید.

## ۲. ساخت پایگاه داده

در Cloudflare یک پایگاه دادهٔ D1 بسازید. نام و شناسهٔ آن را در بخش `d1_databases` فایل `worker/wrangler.toml` قرار دهید. مقدار `database_name` باید با نام واقعی پایگاه داده یکسان باشد.

## ۳. اجرای مهاجرت‌ها

از پوشهٔ `worker`، دستور زیر را برای پایگاه دادهٔ تازه اجرا کنید:

```bash
npx wrangler d1 migrations apply podcast-platform-db --remote
```

نام `podcast-platform-db` باید با مقدار `database_name` در فایل تنظیمات یکسان باشد. Wrangler فایل‌های مهاجرت را از پوشهٔ تعریف‌شده در `migrations_dir` به ترتیب اجرا و سابقهٔ اجرای آن‌ها را ثبت می‌کند. این دستور را برای پایگاه دادهٔ موجود بدون بررسی سابقهٔ مهاجرت‌ها اجرا نکنید.

## ۴. تنظیم Secretهای Worker

از پوشهٔ `worker`، توکن‌ها را با دستور زیر ثبت کنید:

```bash
npx wrangler secret put GITHUB_TOKEN
```

حداقل Secret لازم برای خواندن مخزن خصوصی، `GITHUB_TOKEN` با دسترسی فقط‌خواندنی Contents است. برای مخزن عمومی، این توکن ممکن است ضروری نباشد.

Secretهای اختیاری:

- `GITHUB_WRITE_TOKEN`: دسترسی نوشتن محدود به مخزن؛ برای قابلیت‌های مدیریتی تلگرام
- `TELEGRAM_BOT_TOKEN`: توکن ربات تلگرام
- `TELEGRAM_WEBHOOK_SECRET`: رمز تصادفی وب‌هوک
- `TELEGRAM_ADMIN_USER_ID` و `TELEGRAM_ADMIN_CHAT_ID`: شناسه‌های مدیر مجاز
- `EXTERNAL_ADMIN_TOKEN`: توکن دسترسی به مسیر مدیریت فیدهای خارجی

برای هر Secret، دستور `npx wrangler secret put NAME` را اجرا و مقدار را فقط در ورودی امن ترمینال وارد کنید. هیچ‌کدام را در فایل‌های مخزن قرار ندهید.

## ۵. تنظیم پشتیبان‌گیری GitHub Actions

در تنظیمات مخزن GitHub:

- Repository Variable با نام `D1_DATABASE_NAME` و مقدار نام پایگاه داده بسازید.
- با ابزار age یک جفت‌کلید بسازید و مقدار عمومی آن را در Repository Variable با نام `BACKUP_AGE_RECIPIENT` ذخیره کنید. کلید خصوصی را فقط به‌صورت آفلاین و امن نگه دارید؛ هرگز آن را در GitHub قرار ندهید. بدون این متغیر، گردش‌کار پشتیبان‌گیری اجرا نمی‌شود.
- Secret با نام `CLOUDFLARE_API_TOKEN` و مجوزهای لازم برای خواندن و خروجی گرفتن از D1 بسازید.
- Secret با نام `CLOUDFLARE_ACCOUNT_ID` را ثبت کنید.

## ۶. آزمون و استقرار

```bash
cd worker
npm install
npm test
npx wrangler deploy
```

پس از استقرار، مسیر `/health`، فید RSS و درخواست HEAD فایل صوتی را بررسی کنید.

## هشدار وضعیت

این راهنما هنوز از ابتدا تا انتها روی حساب مستقل نصب و تأیید نشده است. پشتیبان‌گیری، بازیابی، امنیت دسترسی‌ها، وب‌هوک تلگرام و پخش صوت باید پیش از استفادهٔ عملیاتی آزمایش شوند.
