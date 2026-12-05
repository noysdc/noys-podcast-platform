# پلتفرم میزبانی پادکست | Podcast Hosting Platform

**راهنمای جامع نصب، استفاده و توسعه — فارسی و English**

این مخزن یک پلتفرم متن‌باز و خودمیزبان برای انتشار پادکست با GitHub و Cloudflare است. راهنما عمداً مفصل نوشته شده تا بتوانید مخزن را Fork یا کپی کنید، مراحل را قدم‌به‌قدم اجرا کنید و کد را متناسب با نیاز خودتان تغییر دهید.

- وب‌سایت سازنده: [noysdc.ir](https://noysdc.ir)
- پادکست در Castbox: [castbox.fm/ch/7361321](https://castbox.fm/ch/7361321)
- [راهنمای فارسی مستقل](README.fa.md) · [Standalone English guide](README.en.md)

---

# راهنمای فارسی

# مستندات به فارسی

[English](README.en.md) · [صفحهٔ اصلی پروژه](README.md)

**وب‌سایت سازنده:** https://noysdc.ir  
**پادکست در Castbox:** https://castbox.fm/ch/7361321


# معرفی پروژه

این مخزن کد یک پلتفرم میزبانی پادکست را در اختیار شما قرار می‌دهد. به‌جای اینکه برای هر پادکست به یک سرویس میزبانی بسته وابسته باشید، می‌توانید کد را در حساب GitHub خودتان قرار دهید، یک Worker روی Cloudflare اجرا کنید و پایگاه دادهٔ D1 خودتان را بسازید.

اطلاعات پادکست و قسمت‌ها در مخزن GitHub شما نگهداری می‌شود. گردش‌کار انتشار، فهرست `episodes.json` و فید آمادهٔ `feed.xml` را می‌سازد؛ Worker فید آماده را ارائه می‌کند و برای مسیرهای صوتی از فهرست قسمت‌ها استفاده می‌کند. داده‌های ساختاریافته و آمار درخواست‌ها در D1 ذخیره می‌شوند.

این نرم‌افزار برای پادکسترها و تیم‌هایی طراحی شده که می‌خواهند کنترل بیشتری بر انتشار، اطلاعات و زیرساخت خود داشته باشند و با تنظیم و نگهداری سرویس‌های فنی مشکلی ندارند.

## این پروژه چه کاری انجام می‌دهد؟

در ساده‌ترین شکل، شما اطلاعات برنامهٔ پادکست و هر قسمت را در فایل‌های مشخص‌شده ثبت می‌کنید، فایل صوتی را در یک GitHub Release قرار می‌دهید و گردش‌کار انتشار را اجرا می‌کنید. پس از استقرار Worker، شنونده‌ها و اپلیکیشن‌های پادکست می‌توانند از طریق فید RSS به قسمت‌های منتشرشده دسترسی داشته باشند.

این پروژه یک نرم‌افزار قابل نصب و راه‌اندازی مستقل است؛ یک وب‌سایت آماده با حساب میزبانی از پیش ساخته‌شده نیست. هر فرد باید سرویس‌های موردنیاز را در حساب خودش ایجاد و پیکربندی کند.

## معماری و اجزای اصلی

| بخش | وظیفه |
| --- | --- |
| GitHub Repository | نگهداری کد، تنظیمات پادکست، فایل‌های Markdown قسمت‌ها و گردش‌کارها |
| GitHub Releases | نگهداری فایل‌های صوتی قسمت‌ها به‌عنوان فضای ذخیره‌سازی فعلی پروژه |
| Cloudflare Workers | ارائهٔ فید آماده، مسیر قسمت‌ها و فایل‌های صوتی |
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

- تولید فید RSS استاندارد در گردش‌کار انتشار و ارائهٔ فایل آماده به اپلیکیشن‌های پادکست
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

کد فعلی شامل مسیر مدیریتی برای ثبت و خواندن اطلاعات فیدهای RSS خارجی است. این قابلیت فقط با توکن محرمانهٔ حداقل ۳۲ بایتی فعال می‌شود و برای دریافت فراداده و فهرست قسمت‌های فیدهای عمومی طراحی شده است؛ به معنی انتقال مالکیت آن پادکست‌ها یا دسترسی به آمار خصوصی آن‌ها نیست. این مسیر را با محدودیت نرخ در Cloudflare محافظت کنید و فقط نشانی فیدهای مورداعتماد را وارد کنید؛ بررسی نام میزبان به‌تنهایی تضمین کامل در برابر DNS rebinding نیست.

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

این پلتفرم روی حساب‌های GitHub و Cloudflare خودتان نصب می‌شود. با Fork کردن مخزن، یک نسخهٔ مستقل می‌سازید؛ سپس تنظیمات نمونه را با اطلاعات پادکست خودتان جایگزین می‌کنید. هرکس مخزن را کپی می‌کند می‌تواند کد، ظاهر، مسیرها و قابلیت‌ها را مطابق نیاز خودش تغییر دهد. مجوز MIT اجازهٔ استفاده، تغییر و بازتوزیع را با رعایت متن مجوز می‌دهد.

### پیش‌نیازها

- حساب GitHub و حساب Cloudflare با دسترسی Workers و D1
- Node.js نسخهٔ ۲۲ و Wrangler نسخهٔ ۴
- Git برای دریافت و مدیریت نسخهٔ مخزن
- ربات تلگرام، فقط در صورت نیاز به پنل مدیریتی تلگرام

### قدم ۱ — Fork و آماده‌سازی مخزن

1. در GitHub روی **Fork** بزنید و یک نسخه در حساب خودتان بسازید.
2. مخزن Forkشده را روی رایانه Clone کنید:

```bash
git clone https://github.com/YOUR-GITHUB-USERNAME/YOUR-REPOSITORY.git
cd YOUR-REPOSITORY
```

3. در مخزن خودتان وارد **Actions** شوید و در صورت درخواست GitHub، گردش‌کارها را فعال کنید.
4. پوشهٔ `podcasts/sample` را برای پادکست خودتان کپی کنید؛ مثلاً `podcasts/my-show`. شناسهٔ پوشه یا همان `slug` فقط باید شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.
5. پوشهٔ نمونه را پس از ساخت پوشهٔ خودتان حذف کنید تا اطلاعات نمونه با پادکست واقعی اشتباه نشود.

### قدم ۲ — تنظیم اطلاعات پادکست

فایل `podcasts/my-show/show.json` را باز کنید و مقدارها را متناسب با پادکست خودتان تغییر دهید:

| فیلد | کاربرد |
| --- | --- |
| `podcast_id` | شناسهٔ ثابت و یکتای پادکست؛ پس از انتشار آن را تغییر ندهید |
| `slug` | باید دقیقاً با نام پوشه یکی باشد؛ مانند `my-show` |
| `title` و `subtitle` | عنوان و زیرعنوان پادکست |
| `description` | توضیحات عمومی پادکست |
| `language` | زبان محتوا؛ برای فارسی معمولاً `fa-IR` |
| `author` و `owner_name` | نام سازنده و مالک |
| `owner_email` | ایمیل مالک؛ برای تأیید مالکیت در بعضی فهرست‌ها |
| `image_url` | نشانی HTTPS تصویر مربعی کاور |
| `website_url` | نشانی وب‌سایت یا صفحهٔ پادکست |
| `category` | دسته‌بندی معتبر در فهرست‌های پادکست |
| `feed_url` | نشانی کامل فید؛ پس از مشخص‌شدن دامنهٔ Worker تنظیم نهایی می‌شود |

شناسهٔ `podcast_id` و `slug` را پس از انتشار بی‌دلیل عوض نکنید؛ تغییر آن‌ها ممکن است روی فید و شناسایی قسمت‌ها در اپلیکیشن‌ها اثر بگذارد.

### قدم ۳ — ساخت پایگاه داده در Cloudflare

از پوشهٔ `worker` وارد Wrangler شوید و پایگاه داده را بسازید:

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create podcast-platform-db
```

خروجی دستور آخر یک `database_id` اختصاصی به شما می‌دهد. آن را نگه دارید؛ شناسهٔ نمونه‌ای که در مخزن می‌بینید برای حساب شما معتبر نیست.

### قدم ۴ — تنظیم Worker و D1

فایل `worker/wrangler.toml` را باز کنید و مقدارهای نمونه را عوض کنید:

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

- `GITHUB_OWNER`: نام کاربری یا سازمان GitHub مالک مخزن
- `GITHUB_REPO`: نام مخزن Forkشده
- `PRIMARY_PODCAST_SLUG`: شناسهٔ پادکست اصلی
- `PUBLIC_ORIGIN`: فقط ریشهٔ دامنهٔ Worker، بدون مسیر فید و بدون اسلش پایانی
- `database_id`: شناسه‌ای که Cloudflare هنگام ساخت D1 به شما داده است

سپس مقدار `feed_url` در فایل `show.json` را با دامنهٔ نهایی هماهنگ کنید. برای نمونه:

```json
"feed_url": "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/my-show/feed.xml"
```

دامنهٔ `feed_url` باید با `PUBLIC_ORIGIN` یکسان باشد. اگر بعداً دامنهٔ اختصاصی وصل کردید، هر دو مقدار را با آن هماهنگ کنید.

### قدم ۵ — اجرای مهاجرت‌های D1

در پوشهٔ `worker` اجرا کنید:

```bash
npx wrangler d1 migrations apply podcast-platform-db --remote
```

نام پایگاه داده در دستور باید دقیقاً با `database_name` در فایل تنظیمات یکسان باشد. این دستور را روی پایگاه دادهٔ موجود بدون بررسی تاریخچهٔ مهاجرت‌ها اجرا نکنید.

### قدم ۶ — ساخت و ثبت توکن GitHub

Worker برای خواندن اطلاعات پادکست و فهرست قسمت‌ها به GitHub API متصل می‌شود. یک Fine-grained Personal Access Token بسازید:

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens**
2. دسترسی مخزن را روی **Only select repositories** بگذارید و فقط مخزن خودتان را انتخاب کنید.
3. در Repository permissions، دسترسی **Contents: Read-only** را فعال کنید.
4. توکن را کپی کنید؛ GitHub معمولاً مقدار کامل آن را فقط هنگام ساخت نشان می‌دهد.

از پوشهٔ `worker` این دستور را اجرا کنید و توکن را در ورودی امن وارد کنید:

```bash
npx wrangler secret put GITHUB_TOKEN
```

برای مدیریت تلگرام، توکن جداگانه‌ای با دسترسی‌های محدود موردنیاز آن قابلیت بسازید و با نام `GITHUB_WRITE_TOKEN` ثبت کنید. دسترسی‌های لازم در راهنمای [نصب](docs/fa/installation.md) توضیح داده شده است.

**توکن‌ها را در `wrangler.toml`، فایل‌های JSON، کد یا Commit قرار ندهید.** از Wrangler Secrets استفاده کنید.

### قدم ۷ — ساخت فید و استقرار اولیه

در GitHub مخزن خودتان به **Actions → Build podcast episode indexes → Run workflow** بروید و گردش‌کار را یک بار دستی اجرا کنید. این گردش‌کار فایل‌های `episodes.json` و `feed.xml` را می‌سازد. پس از آن تغییر فایل‌های قسمت یا `show.json` نیز باعث بازسازی خودکار می‌شود.

سپس از پوشهٔ `worker` اجرا کنید:

```bash
npm test
npx wrangler deploy
```

Cloudflare آدرس Worker را نمایش می‌دهد. اگر دامنهٔ اختصاصی دارید، می‌توانید آن را از بخش **Workers & Pages → Worker → Settings → Domains & Routes** متصل کنید. برای تغییر دامنه، `PUBLIC_ORIGIN` و `feed_url` را نیز به‌روزرسانی و Worker را دوباره Deploy کنید.

### قدم ۸ — تنظیم Secretهای اختیاری

هر Secret را جداگانه با دستور `npx wrangler secret put NAME` ثبت کنید:

| نام Secret | نیاز |
| --- | --- |
| `GITHUB_TOKEN` | الزامی؛ توکن فقط‌خواندنی GitHub |
| `GITHUB_WRITE_TOKEN` | برای عملیات نوشتن و مدیریت تلگرام |
| `TELEGRAM_BOT_TOKEN` | فقط برای ربات تلگرام |
| `TELEGRAM_WEBHOOK_SECRET` | فقط برای اعتبارسنجی وب‌هوک |
| `TELEGRAM_ADMIN_USER_ID` | شناسهٔ عددی مدیر مجاز |
| `TELEGRAM_ADMIN_CHAT_ID` | شناسهٔ گفت‌وگوی خصوصی مدیر |
| `EXTERNAL_ADMIN_TOKEN` | اختیاری؛ توکن تصادفی حداقل ۳۲ بایتی برای مسیر مدیریت فیدهای خارجی |

مسیر مدیریت فیدهای خارجی را فقط در صورت نیاز فعال کنید. در Cloudflare برای `/admin/external-podcasts` محدودیت نرخ درخواست قرار دهید و فقط URLهایی را وارد کنید که به منبع آن‌ها اعتماد دارید. اعتبارسنجی نام میزبان به‌تنهایی تضمین کامل در برابر DNS rebinding نیست.

### قدم ۹ — بررسی نصب

پس از Deploy، این مسیرها را در مرورگر باز کنید:

- `https://YOUR-WORKER/health`: باید وضعیت `ok` برگرداند. وضعیت `configuration_required` یعنی بخشی از اتصال D1، GitHub یا دامنه هنوز درست تنظیم نشده است.
- `https://YOUR-WORKER/my-show/feed.xml`: فید RSS پادکست.
- `https://YOUR-WORKER/my-show/audio/EPISODE-ID`: مسیر فایل صوتی پس از انتشار قسمت.

برای بررسی فایل صوتی، درخواست HEAD نیز بفرستید. جزئیات بیشتر در [راهنمای نصب](docs/fa/installation.md) آمده است.

## ساختار پوشه‌ها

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

## انتشار اولین قسمت

برای انتشار هر قسمت، فایل صوتی و فایل Markdown باید با هم هماهنگ باشند. فرض کنیم نام فایل صوتی `episode-001.mp3` و شناسهٔ پادکست `my-show` است.

### ۱. ساخت GitHub Release و بارگذاری صوت

1. در مخزن خودتان وارد **Releases → Draft a new release** شوید.
2. یک Tag یکتا بسازید؛ برای نمونه `ep-001`.
3. فایل صوتی را با نام ساده و انگلیسی، مانند `episode-001.mp3`، به Release اضافه کنید.
4. Release را منتشر کنید؛ فایل صوتی نباید فقط در حالت Draft باقی بماند.

### ۲. ساخت فایل Markdown قسمت

فایل `podcasts/my-show/episodes/_template.md` را کپی کنید و نام نسخهٔ جدید را دقیقاً `episode-001.md` بگذارید. در ابتدای فایل، فرادادهٔ YAML را تکمیل کنید. نمونهٔ حداقلی:

```yaml
---
title: "عنوان قسمت"
description: |
  توضیح عمومی قسمت که در فید RSS نمایش داده می‌شود.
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
متن توضیحات تکمیلی یا یادداشت‌های قسمت
```

نکته‌ها:

- نام فایل Markdown و نام فایل صوتی بدون پسوند باید دقیقاً یکسان باشند.
- مقدار `release_tag` باید با Tag همان GitHub Release مطابقت داشته باشد.
- وضعیت می‌تواند `draft`، `scheduled`، `published` یا `archived` باشد.
- برای انتشار زمان‌بندی‌شده، `status: "scheduled"` و یک زمان آینده با قالب ISO 8601 در `published_at` قرار دهید؛ نمونه: `2026-12-20T09:00:00Z`.
- اگر وضعیت `published` باشد و `published_at` خالی بماند، گردش‌کار زمان انتشار را ثبت می‌کند.
- قسمت‌های `draft` و `archived` وارد فید عمومی نمی‌شوند.
- شناسهٔ `episode_id` و `guid` پس از انتشار نباید بی‌دلیل تغییر کنند.
- YAML را با دقت ویرایش کنید؛ خطای ساختاری در فراداده می‌تواند مانع ساخت فید شود.

### ۳. اجرای گردش‌کار انتشار

1. فایل Markdown را Commit و Push کنید.
2. در GitHub به **Actions → Publish podcast episode → Run workflow** بروید.
3. در ورودی `markdown_path` مسیر دقیق فایل را وارد کنید:

```text
podcasts/my-show/episodes/episode-001.md
```

گردش‌کار فایل صوتی Release را پیدا و بررسی می‌کند، مدت و حجم آن را می‌خواند، شناسه و مشخصات فنی قسمت را در Markdown می‌نویسد و فهرست قسمت‌ها و RSS را بازسازی می‌کند. در پایان، تغییرات تولیدشده را به شاخهٔ `main` Commit می‌کند.

### ۴. بررسی نتیجه

پس از موفقیت گردش‌کار، فید را باز کنید:

```text
https://YOUR-WORKER/my-show/feed.xml
```

فید آماده ممکن است به‌دلیل کش کوتاه‌مدت با کمی تأخیر تغییر را نشان دهد. مسیر صوتی قسمت نیز به این شکل است:

```text
https://YOUR-WORKER/my-show/audio/EPISODE-ID
```

برای هر ویرایش بعدی در فراداده، گردش‌کار ساخت فهرست قسمت‌ها به‌صورت خودکار اجرا می‌شود. راهنمای فنی: [انتشار قسمت‌ها](docs/fa/publishing.md).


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

## محدودیت‌ها و نکات پیش از استفادهٔ عملیاتی

این پروژه در حال توسعه است و هنوز نباید بدون آزمون مستقل، زیرساختی با آمادگی تولیدیِ تضمین‌شده تلقی شود. پیش از انتقال پادکست اصلی، یک پادکست آزمایشی بسازید و این موارد را بررسی کنید:

- **سقف سرویس‌ها:** محدودیت درخواست، زمان CPU، API و پایگاه داده به پلن و شرایط روز GitHub و Cloudflare وابسته است. پیش از انتخاب پلن، مستندات رسمی و مصرف واقعی نصب خودتان را بررسی کنید؛ یک عدد ثابت برای همهٔ نصب‌ها وجود ندارد.
- **ذخیره‌سازی صوت:** فایل‌ها در نسخهٔ فعلی روی GitHub Releases قرار می‌گیرند. این سرویس CDN تخصصی پادکست نیست و ظرفیت یا پهنای‌باند نامحدود تضمین نمی‌کند.
- **بار پردازشی:** حجم فید، تعداد قسمت‌ها، درخواست‌های هم‌زمان و عملیات Worker بر مصرف CPU و D1 اثر می‌گذارند. با دادهٔ واقعی و نزدیک به حجم مورد انتظار آزمایش کنید.
- **کش و دامنه:** رفتار Cache API به مسیر و دامنهٔ استقرار وابسته است. فید و فایل صوتی را از دامنهٔ نهایی خودتان آزمایش کنید.
- **پشتیبان و بازیابی:** فایل پشتیبان D1 رمزگذاری‌شده است و Artifact آن پس از ۷ روز منقضی می‌شود. بازیابی مستقل هنوز به‌صورت عملی تأیید نشده؛ حتماً Restore Drill انجام دهید و نسخه‌ای خارج از GitHub نگه دارید.
- **محدودیت امنیتی ورود فید:** برای مسیر `/admin/external-podcasts` در Cloudflare محدودیت نرخ تنظیم کنید. بررسی hostname تضمین کامل در برابر DNS rebinding نیست؛ فقط منابع مورداعتماد را وارد کنید.
- **آمادگی تولید:** نصب از صفر، بازیابی، پخش فایل‌های صوتی بزرگ و سهمیه‌های ارائه‌دهنده باید در حساب‌های مستقل آزمایش شوند.

## پشتیبان‌گیری و بازیابی

گردش‌کار **Backup D1 database** به‌صورت زمان‌بندی‌شده و دستی قابل اجراست. خروجی SQL پیش از بارگذاری با ابزار age رمزگذاری می‌شود؛ فقط فایل `.sql.age` به‌عنوان Artifact بارگذاری می‌شود و پس از ۷ روز منقضی خواهد شد. برای ساخت کلید age می‌توانید ابزار age را نصب و این دستورها را اجرا کنید:

```bash
age-keygen -o age-identity.txt
age-keygen -y age-identity.txt
```

خروجی دستور دوم مقدار عمومی (recipient) است که در `BACKUP_AGE_RECIPIENT` قرار می‌گیرد. فایل `age-identity.txt` کلید خصوصی شماست؛ آن را فقط به‌صورت آفلاین و در محل امن نگه دارید و هرگز در مخزن یا GitHub قرار ندهید.

برای فعال شدن آن، متغیرهای `D1_DATABASE_NAME` و `BACKUP_AGE_RECIPIENT` و Secretهای `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` را در مخزن خود تنظیم کنید. کلید خصوصی age باید آفلاین و خارج از GitHub نگهداری شود.

فایل‌های کد و اطلاعات متنی در GitHub قرار دارند؛ پشتیبان D1 جایگزین نسخهٔ پشتیبان مخزن GitHub نیست. نسخه‌های پشتیبان Actions نیز مدت نگهداری محدودی دارند؛ آن‌ها را مطابق سیاست نگهداری خود دریافت و در محل امن دیگری نگهداری کنید.

بازیابی را ابتدا روی یک پایگاه دادهٔ تازه و آزمایشی انجام دهید. راهنمای کامل: [پشتیبان‌گیری و بازیابی](docs/fa/backup.md).

## ربات تلگرام (اختیاری)

ربات تلگرام یک رابط مدیریتی خصوصی است و برای کارکرد اصلی فید RSS الزامی نیست. برای فعال‌سازی، ابتدا در تلگرام به [@BotFather](https://t.me/BotFather) پیام دهید، دستور `/newbot` را اجرا کنید و توکن ربات را دریافت کنید.

### تنظیم اطلاعات مدیر

1. به ربات خودتان پیام خصوصی بدهید و `/start` را ارسال کنید.
2. برای دریافت شناسه‌ها، اگر وب‌هوک قبلی فعال است ابتدا آن را موقتاً حذف کنید؛ سپس آدرس زیر را با توکن خود در مرورگر باز کنید:

```text
https://api.telegram.org/bot<BOT-TOKEN>/getUpdates
```

3. مقدار `message.from.id` شناسهٔ کاربر مدیر و `message.chat.id` شناسهٔ گفت‌وگوی خصوصی است. این دو مقدار را در Secretهای `TELEGRAM_ADMIN_USER_ID` و `TELEGRAM_ADMIN_CHAT_ID` قرار دهید.
4. یک رشتهٔ تصادفی و امن برای `TELEGRAM_WEBHOOK_SECRET` انتخاب کنید.
5. توکن‌ها را در Worker ثبت کنید:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put TELEGRAM_ADMIN_USER_ID
npx wrangler secret put TELEGRAM_ADMIN_CHAT_ID
npx wrangler secret put GITHUB_WRITE_TOKEN
```

### ثبت وب‌هوک

وب‌هوک را روی دامنهٔ Worker خودتان ثبت کنید. مقدار دامنه و Secret را با مقادیر واقعی جایگزین کنید:

```bash
curl -X POST "https://api.telegram.org/bot<BOT-TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://YOUR-WORKER.workers.dev/telegram/webhook","secret_token":"YOUR-WEBHOOK-SECRET","allowed_updates":["message","callback_query"]}'
```

پاسخ موفق باید شامل `"ok": true` باشد. سپس در ربات `/start` را بفرستید.

قابلیت‌های ربات به نسخهٔ جاری پروژه وابسته است و شامل برخی عملیات مدیریتی قسمت‌ها و گزارش‌ها می‌شود. فقط شناسهٔ مدیر و گفت‌وگوی خصوصی مجاز باید امکان استفاده داشته باشند. پیش از استفادهٔ عملیاتی، محدودیت دسترسی و وب‌هوک را آزمایش کنید. راهنمای تکمیلی: [ربات تلگرام](docs/fa/telegram.md).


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

**Younes Shojaei**  
بنیان‌گذار و طراح پروژه | پادکستر ایرانی

این پروژه تلاشی مستقل برای در دسترس‌تر کردن ابزارهای انتشار پادکست و افزایش اختیار سازندگان است.

---


---

# English guide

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

