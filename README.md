# پلتفرم میزبانی پادکست

**یک پلتفرم رایگان و متن‌باز برای میزبانی، مدیریت و انتشار پادکست؛ با زیرساختی که خودتان راه‌اندازی و کنترل می‌کنید.**

این پروژه به ابتکار و طراحی **unes shojaei**، پادکستر ایرانی، شکل گرفته است. ایده از یک نیاز عملی در مسیر تولید پادکست آمده: داشتن راهی برای انتشار قسمت‌ها، ارائهٔ فید استاندارد RSS، مدیریت فایل‌های صوتی و مشاهدهٔ آمار فنی انتشار؛ بدون وابستگی اجباری به هاست‌های اشتراکی و سرویس‌های پولی.

هدف این پروژه این است که سازندهٔ پادکست بتواند زیرساخت انتشار خودش را با حساب‌ها و منابع خودش راه‌اندازی کند، داده‌هایش را در اختیار داشته باشد و برای استفاده از نرم‌افزار، اشتراک ماهانه یا پرداخت به سازندهٔ این پروژه لازم نباشد.

> **وضعیت پروژه: در حال توسعه**
>
> کد، ساختار مخزن، مهاجرت‌های پایگاه داده و بررسی‌های خودکار در حال آماده‌سازی برای استفادهٔ مستقل هستند. پیش از استفادهٔ عملیاتی، راه‌اندازی و بازیابی را در حساب‌های مستقل خودتان آزمایش کنید. این مخزن هنوز یک نسخهٔ پایدار و پشتیبانی‌شدهٔ تجاری معرفی نمی‌شود.

---

## فهرست مطالب

- [فارسی](#معرفی-پروژه)
  - [این پروژه چه کاری انجام می‌دهد؟](#این-پروژه-چه-کاری-انجام-میدهد)
  - [معماری و اجزای اصلی](#معماری-و-اجزای-اصلی)
  - [امکانات](#امکانات)
  - [چه چیزهایی در پروژه نیست؟](#چه-چیزهایی-در-پروژه-نیست)
  - [پیش‌نیازها](#پیشنیازها)
  - [راه‌اندازی در حساب شخصی](#راهاندازی-در-حساب-شخصی)
  - [ساختار پوشه‌ها](#ساختار-پوشهها)
  - [انتشار یک قسمت](#انتشار-یک-قسمت)
  - [فید و آدرس‌های عمومی](#فید-و-آدرسهای-عمومی)
  - [آمار و حریم خصوصی](#آمار-و-حریم-خصوصی)
  - [پشتیبان‌گیری و بازیابی](#پشتیبانگیری-و-بازیابی)
  - [ربات تلگرام](#ربات-تلگرام)
  - [مستندات فارسی](#مستندات-فارسی)
  - [مشارکت و گزارش مشکل](#مشارکت-و-گزارش-مشکل)
  - [مجوز و سازنده](#مجوز-و-سازنده)
- [English](#podcast-hosting-platform)

# معرفی پروژه

این مخزن کد یک پلتفرم میزبانی پادکست را در اختیار شما قرار می‌دهد. به‌جای اینکه برای هر پادکست به یک سرویس میزبانی بسته وابسته باشید، می‌توانید کد را در حساب GitHub خودتان قرار دهید، یک Worker روی Cloudflare اجرا کنید و پایگاه دادهٔ D1 خودتان را بسازید.

اطلاعات توصیفی پادکست و قسمت‌ها در مخزن GitHub شما نگهداری می‌شود. Worker بر اساس این اطلاعات فید RSS و مسیرهای عمومی قسمت‌ها را ارائه می‌کند. داده‌های ساختاریافته و آمار درخواست‌ها در D1 ذخیره می‌شوند.

این نرم‌افزار برای پادکسترها و تیم‌هایی طراحی شده که می‌خواهند کنترل بیشتری بر انتشار، اطلاعات و زیرساخت خود داشته باشند و با تنظیم و نگهداری سرویس‌های فنی مشکلی ندارند.

## این پروژه چه کاری انجام می‌دهد؟

در ساده‌ترین شکل، شما اطلاعات برنامهٔ پادکست و هر قسمت را در فایل‌های مشخص‌شده ثبت می‌کنید، فایل صوتی را در یک GitHub Release قرار می‌دهید و گردش‌کار انتشار را اجرا می‌کنید. پس از استقرار Worker، شنونده‌ها و اپلیکیشن‌های پادکست می‌توانند از طریق فید RSS به قسمت‌های منتشرشده دسترسی داشته باشند.

این پروژه یک نرم‌افزار قابل نصب و راه‌اندازی مستقل است؛ یک وب‌سایت آماده با حساب میزبانی از پیش ساخته‌شده نیست. هر فرد باید سرویس‌های موردنیاز را در حساب خودش ایجاد و پیکربندی کند.

## معماری و اجزای اصلی

| بخش | وظیفه |
| --- | --- |
| GitHub Repository | نگهداری کد، تنظیمات پادکست، فایل‌های Markdown قسمت‌ها و گردش‌کارها |
| GitHub Releases | نگهداری فایل‌های صوتی قسمت‌ها به‌عنوان فضای ذخیره‌سازی فعلی پروژه |
| Cloudflare Workers | اجرای API و ارائهٔ فید RSS، مسیر قسمت‌ها و فایل‌های صوتی |
| Cloudflare D1 | ذخیرهٔ داده‌های ساختاریافته، گزارش درخواست‌ها، اطلاعات مدیریتی و سوابق لازم |
| GitHub Actions | اجرای آزمون‌ها، ساخت نسخهٔ تک‌فایلی، انتشار قسمت و تهیهٔ نسخهٔ پشتیبان |
| Telegram Bot (اختیاری) | ابزار مدیریتی خصوصی برای برخی عملیات و گزارش‌ها |

**نکته دربارهٔ فایل صوتی:** در پیاده‌سازی فعلی، فایل‌های صوتی از GitHub Releases دریافت می‌شوند و Worker درخواست‌های فایل را به آن‌ها هدایت می‌کند. این انتخاب، راهی ساده برای شروع است؛ اما نباید آن را معادل یک CDN تخصصی یا تضمین مستقل ظرفیت و دسترس‌پذیری دانست. پیش از استفادهٔ گسترده، محدودیت‌ها و شرایط سرویس‌های انتخابی خود را بررسی کنید.

## امکانات

### مدیریت چند پادکست

- پشتیبانی از چند پادکست در یک نصب، با شناسه و مسیر مستقل برای هر پادکست
- تنظیم عنوان، توضیحات، زبان، نام سازنده، تصویر، دسته‌بندی و اطلاعات مالک
- نگهداری اطلاعات هر پادکست در پوشهٔ جداگانه
- امکان تعیین پادکست اصلی برای مسیر کوتاه فید

### فید RSS و انتشار قسمت

- تولید فید RSS استاندارد برای اپلیکیشن‌های پادکست
- پشتیبانی از اطلاعات رایج RSS و تگ‌های اختصاصی پادکست
- مسیر پایدار برای هر قسمت و فایل صوتی
- پشتیبانی از قسمت کامل، تریلر و محتوای تکمیلی
- نگهداری شناسهٔ پایدار قسمت برای جلوگیری از شناسایی دوبارهٔ آن به‌عنوان یک قسمت تازه
- پشتیبانی از فصل‌بندی قسمت‌ها در صورت تعریف اطلاعات فصل‌ها
- پشتیبانی از اطلاعات رونوشت در صورت تعریف نشانی و نوع فایل آن
- امکان نگهداری قسمت در وضعیت پیش‌نویس، زمان‌بندی‌شده، منتشرشده یا بایگانی‌شده

### ارائهٔ فایل صوتی

- پشتیبانی از درخواست‌های GET و HEAD
- عبور دادن درخواست‌های Range برای پخش و جابه‌جایی در فایل
- حفظ اطلاعات فنی پاسخ مانند Content-Type، Content-Length و Content-Range در صورت ارائه از منبع فایل

### آمار فنی

- ثبت درخواست‌های فید و فایل صوتی
- تفکیک درخواست‌های GET، HEAD و Range
- ثبت وضعیت پاسخ و حجم تقریبی دادهٔ منتقل‌شده
- دسته‌بندی احتمالی برنامه یا پلتفرم بر اساس User-Agent
- ذخیرهٔ اطلاعات آماری در پایگاه دادهٔ D1

**محدودیت مهم آمار:** تعداد درخواست‌ها برابر با تعداد شنونده یا پخش واقعی نیست. اپلیکیشن‌ها ممکن است برای بررسی فید، پیش‌بارگذاری، دانلود، تلاش مجدد یا جابه‌جایی در فایل درخواست‌های متعدد ارسال کنند. این پروژه ادعای اندازه‌گیری قطعی شنوندهٔ یکتا یا مدت گوش‌دادن را ندارد.

### مدیریت و نگهداری

- بررسی وضعیت سرویس از مسیر Health
- بررسی دوره‌ای برخی مسیرهای فید و صوت از طریق زمان‌بندی Worker
- ثبت رخدادهای بررسی سامانه در D1
- تعریف مسیرهای انتقال فید برای زمان مهاجرت
- ابزار اختیاری مدیریت از طریق ربات تلگرام
- گردش‌کار تهیهٔ نسخهٔ پشتیبان SQL از D1
- آزمون‌های خودکار و ساخت نسخهٔ تک‌فایلی Worker

### ورود اطلاعات فیدهای دیگر

کد فعلی شامل مسیر مدیریتی برای ثبت و خواندن اطلاعات فیدهای RSS خارجی است. این قابلیت برای دریافت فراداده و فهرست قسمت‌های فیدهای عمومی طراحی شده است؛ به معنی انتقال مالکیت آن پادکست‌ها، دسترسی به آمار خصوصی آن‌ها یا دریافت اطلاعاتی فراتر از داده‌های عمومی RSS نیست.

## چه چیزهایی در پروژه نیست؟

این پروژه با هدف ارائهٔ یک زیرساخت مستقل و ساده ساخته می‌شود. موارد زیر جزو هدف‌های آن نیستند:

- تبلیغات پویا یا تزریق خودکار آگهی
- اشتراک پولی، دیوار پرداخت یا فید خصوصی پولی
- دریافت حق اشتراک از پادکستر برای استفاده از نرم‌افزار
- وعدهٔ آمار قطعی شنونده یا مدت گوش‌دادن، بدون دادهٔ معتبر
- ارائهٔ حساب میزبانی آماده یا مدیریت رایگان زیرساخت کاربران توسط سازندهٔ پروژه

خود نرم‌افزار تحت مجوز MIT منتشر می‌شود؛ اما سرویس‌هایی مانند GitHub و Cloudflare حساب، شرایط استفاده و محدودیت‌های مستقل خودشان را دارند. هزینهٔ احتمالی مصرف این سرویس‌ها به حساب و میزان استفادهٔ هر فرد بستگی دارد و از طرف این پروژه رایگان یا تضمین‌شده نیست.

## پیش‌نیازها

برای نصب مستقل به این موارد نیاز دارید:

1. حساب GitHub و یک مخزن برای کد و اطلاعات پادکست
2. حساب Cloudflare با امکان استفاده از Workers و D1
3. Node.js نسخهٔ ۲۲
4. Wrangler نسخهٔ ۴
5. آشنایی پایه با تنظیم متغیرها و Secretها و اجرای دستورهای نصب
6. یک ربات تلگرام، فقط اگر بخواهید قابلیت مدیریتی تلگرام را فعال کنید

برای انتشار قسمت‌ها، GitHub Actions باید اجازهٔ خواندن و به‌روزرسانی فایل‌های مخزن را داشته باشد. برای پشتیبان‌گیری خودکار نیز به توکن Cloudflare با دسترسی‌های لازم نیاز دارید.

## راه‌اندازی در حساب شخصی

راهنمای کامل و مرحله‌به‌مرحله در [راهنمای نصب فارسی](docs/fa/installation.md) قرار دارد. خلاصهٔ مراحل:

1. این مخزن را Fork کنید یا یک کپی مستقل در حساب GitHub خود بسازید.
2. پوشهٔ `podcasts/sample` را برای پادکست خودتان کپی و فایل `show.json` را تکمیل کنید.
3. در Cloudflare یک Worker و یک پایگاه دادهٔ D1 برای نصب خود ایجاد کنید.
4. مقادیر `GITHUB_OWNER`، `GITHUB_REPO`، `PRIMARY_PODCAST_SLUG` و `PUBLIC_ORIGIN` را در `worker/wrangler.toml` مطابق حساب خودتان تنظیم کنید.
5. مقدار `database_name` و `database_id` را با اطلاعات D1 خودتان جایگزین کنید.
6. مقدار `feed_url` در فایل `podcasts/{slug}/show.json` را با آدرس نهایی فید خودتان هماهنگ کنید. دامنهٔ آن باید با `PUBLIC_ORIGIN` یکسان باشد.
7. مهاجرت‌های پایگاه داده را اجرا و Secretهای موردنیاز را تنظیم کنید.
8. وابستگی‌ها را نصب، آزمون‌ها را اجرا و Worker را مستقر کنید.
9. مسیر Health، فید RSS و درخواست HEAD فایل صوتی را بررسی کنید.

نمونهٔ فرمان‌های پایه از پوشهٔ `worker`:

```bash
npm install
npm test
npx wrangler d1 migrations apply podcast-platform-db --remote
npx wrangler deploy
```

نام پایگاه داده در فرمان مهاجرت باید با مقدار واقعی `database_name` در تنظیمات شما یکسان باشد. شناسهٔ نمونهٔ D1 در فایل تنظیمات معتبر برای حساب شما نیست؛ آن را حتماً با شناسهٔ واقعی پایگاه دادهٔ خود جایگزین کنید.

**هیچ‌وقت توکن‌ها، رمز وب‌هوک یا شناسه‌های محرمانه را در فایل‌های مخزن قرار ندهید.** برای اطلاعات محرمانه از Secretهای Cloudflare و GitHub Actions استفاده کنید.

## ساختار پوشه‌ها

```text
.
├── .github/
│   ├── scripts/             # اسکریپت‌های گردش‌کار
│   └── workflows/           # آزمون، انتشار، پشتیبان‌گیری و ساخت Worker
├── assets/                  # فایل‌های تصویری نمونه
├── docs/
│   ├── fa/                  # مستندات فارسی
│   └── en/                  # مستندات انگلیسی
├── migrations/              # مهاجرت‌های پایگاه داده D1
├── podcasts/
│   └── sample/
│       ├── show.json        # اطلاعات اصلی پادکست نمونه
│       └── episodes/        # فایل‌های Markdown قسمت‌ها
└── worker/
    ├── src/                 # کد اصلی Cloudflare Worker
    ├── test/                # آزمون‌های خودکار
    ├── wrangler.toml        # تنظیمات استقرار
    └── single-file-worker.js
```

### اطلاعات هر پادکست کجا قرار می‌گیرد؟

- اطلاعات اصلی هر پادکست در `podcasts/{slug}/show.json` قرار دارد.
- اطلاعات هر قسمت در یک فایل Markdown با فرادادهٔ YAML در ابتدای فایل ذخیره می‌شود.
- فایل الگوی قسمت در `podcasts/{slug}/episodes/_template.md` قرار دارد.
- فایل صوتی فعلاً به‌عنوان Asset در GitHub Release نگهداری می‌شود.
- داده‌های عملیاتی و آماری در D1 ذخیره می‌شوند.

## انتشار یک قسمت

گردش‌کار انتشار از طریق GitHub Actions اجرا می‌شود:

1. یک فایل Markdown برای قسمت در مسیر `podcasts/{slug}/episodes/` بسازید.
2. فرادادهٔ YAML را بر اساس فایل الگو تکمیل کنید؛ از جمله عنوان، توضیحات، شناسه، وضعیت، نام فایل صوتی و برچسب Release.
3. فایل صوتی را با نام دقیق ثبت‌شده در فراداده، به یک GitHub Release اضافه کنید.
4. در بخش Actions، گردش‌کار **Publish podcast episode** را اجرا و مسیر فایل Markdown را وارد کنید.
5. اسکریپت انتشار وجود فایل صوتی، تطابق نام فایل، اطلاعات Release و مدت فایل را بررسی و اطلاعات فنی قسمت را در Markdown ثبت می‌کند.
6. پس از بررسی نهایی، وضعیت قسمت را به منتشرشده یا زمان‌بندی‌شده تغییر دهید و تغییرات را ثبت کنید.

قسمت‌های پیش‌نویس و بایگانی‌شده در فید عمومی قرار نمی‌گیرند. شناسهٔ پایدار قسمت منتشرشده را بدون برنامهٔ مهاجرت تغییر ندهید.

راهنمای جزئیات: [انتشار قسمت‌ها](docs/fa/publishing.md)

## فید و آدرس‌های عمومی

برای هر پادکست با شناسهٔ نمونهٔ `sample`، مسیرهای اصلی به این شکل‌اند:

| مسیر | کاربرد |
| --- | --- |
| `/sample/feed.xml` | فید RSS پادکست |
| `/sample/audio/{episode-id}` | فایل صوتی قسمت |
| `/sample/e/{episode-id}` | مسیر قسمت |
| `/sample/chapters/{episode-id}.json` | اطلاعات فصل‌بندی، در صورت وجود |
| `/feed.xml` | نام مستعار فید پادکست اصلی |
| `/health` | وضعیت سرویس |

به‌جای `sample` از شناسهٔ پادکست خودتان استفاده کنید. اگر دامنهٔ Worker یا مسیر فید تغییر کرد، اطلاعات فید را هم به‌روزرسانی کنید. برای مهاجرت فید از راهنمای [معماری و مسیرها](docs/fa/architecture.md) استفاده کنید.

## آمار و حریم خصوصی

آمار بر پایهٔ درخواست‌های HTTP ثبت می‌شود. پروژه برای تحلیل درخواست‌ها طراحی شده و نباید از داده‌های آن نتیجهٔ قطعی دربارهٔ تعداد شنوندگان گرفت.

در تنظیم نمونه، ذخیرهٔ IP خام غیرفعال است. پیش از استفاده، تنظیمات داده و حریم خصوصی را مطابق قوانین و نیازهای محل فعالیت خود بررسی کنید. راهنمای بیشتر: [آمار و تحلیل](docs/fa/analytics.md).

## پشتیبان‌گیری و بازیابی

گردش‌کار **Backup D1 database** به‌صورت زمان‌بندی‌شده و دستی قابل اجراست. خروجی SQL به‌صورت Artifact در GitHub Actions نگهداری می‌شود. برای فعال شدن آن باید متغیر `D1_DATABASE_NAME` و Secretهای `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` را در مخزن خود تنظیم کنید.

فایل‌های کد و اطلاعات متنی در GitHub قرار دارند؛ پشتیبان D1 جایگزین نسخهٔ پشتیبان مخزن GitHub نیست. نسخه‌های پشتیبان Actions نیز مدت نگهداری محدودی دارند؛ آن‌ها را مطابق سیاست نگهداری خود دریافت و در محل امن دیگری نگهداری کنید.

بازیابی را ابتدا روی یک پایگاه دادهٔ تازه و آزمایشی انجام دهید. راهنمای کامل: [پشتیبان‌گیری و بازیابی](docs/fa/backup.md).

## ربات تلگرام

ربات تلگرام اختیاری است و برای برخی عملیات مدیریتی و مشاهدهٔ گزارش‌ها به کار می‌رود. برای فعال‌سازی آن باید توکن ربات، رمز وب‌هوک و شناسهٔ مدیر مجاز را به‌صورت Secret تنظیم کنید. فایل‌های Markdown در GitHub منبع اصلی اطلاعات قسمت‌ها باقی می‌مانند.

راهنمای تنظیم: [ربات تلگرام](docs/fa/telegram.md).

## مستندات فارسی

- [راهنمای نصب و راه‌اندازی](docs/fa/installation.md)
- [معماری پروژه و مسیرها](docs/fa/architecture.md)
- [انتشار قسمت‌ها](docs/fa/publishing.md)
- [آمار و تحلیل](docs/fa/analytics.md)
- [پشتیبان‌گیری و بازیابی](docs/fa/backup.md)
- [ربات تلگرام](docs/fa/telegram.md)
- [سیاست امنیتی](SECURITY.md)

## مشارکت و گزارش مشکل

پیشنهادها، گزارش خطاها و مشارکت در توسعه ارزشمند هستند. برای گزارش مشکل، تا حد امکان نسخه، مراحل بازتولید، نتیجهٔ مورد انتظار و نتیجهٔ واقعی را توضیح دهید. اطلاعات محرمانه، توکن‌ها، داده‌های خصوصی و اطلاعات شنوندگان را در Issueها قرار ندهید.

برای گزارش آسیب‌پذیری امنیتی، از روش خصوصی معرفی‌شده در [SECURITY.md](SECURITY.md) استفاده کنید و جزئیات قابل سوءاستفاده را در Issue عمومی منتشر نکنید.

## مجوز و سازنده

این پروژه تحت مجوز [MIT](LICENSE) منتشر می‌شود. استفاده، تغییر و بازتوزیع نرم‌افزار با رعایت شرایط مجوز آزاد است. مجوز پروژه به معنی رایگان بودن سرویس‌های شخص ثالث مانند GitHub یا Cloudflare نیست.

**unes shojaei**  
بنیان‌گذار و طراح پروژه | پادکستر ایرانی

این پروژه تلاشی مستقل برای در دسترس‌تر کردن ابزارهای انتشار پادکست و افزایش اختیار سازندگان است.

---

# Podcast Hosting Platform

**A free and open-source platform for hosting, managing, and publishing podcasts on infrastructure that you deploy and control.**

This project was initiated and designed by **unes shojaei**, an Iranian podcaster. It grew out of a practical need: a way to publish episodes, provide standards-based RSS feeds, manage audio delivery, and inspect basic delivery activity without being locked into a paid hosting subscription.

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

Podcast and episode metadata live in your GitHub repository. The Worker uses that information to serve RSS feeds and public episode routes. Structured operational data and request analytics are stored in D1.

The project is intended for podcasters and teams who want more control over publishing, metadata, and infrastructure and are comfortable configuring and maintaining their own services.

This is deployable software, not a ready-made hosted account. Each operator must create and configure the required services in their own accounts.

## Architecture and main components

| Component | Responsibility |
| --- | --- |
| GitHub Repository | Source code, podcast configuration, episode Markdown files, and workflows |
| GitHub Releases | Current storage location for episode audio files |
| Cloudflare Workers | Runs the API and serves RSS feeds, episode routes, and audio delivery |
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

- Generate standards-based RSS feeds for podcast applications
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

**unes shojaei**  
Founder & Project Designer | Iranian Podcaster

An independent project to make podcast publishing tools more accessible and give creators more control over their publishing infrastructure.
