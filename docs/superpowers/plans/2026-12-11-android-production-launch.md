# Android Production Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** تحويل رسالة تطبيق أندرويد من التجربة المغلقة إلى الإتاحة العامة، وربط البانر وصفحة `/android` والفوتر والمحتوى المقدم للزواحف بالإطلاق الإنتاجي ورابط Google Play.

**Architecture:** نحتفظ بالمسارات والملفات والمكونات الحالية ونعدل المحتوى والسلوك بأقل قدر ممكن. يبقى `src/utils/android-beta.js` مصدر الرابط والمسار ونصوص البانر، وتبقى `src/content/android-beta-page.js` مصدر محتوى الصفحة المشترك بين React والـSEO worker. تضاف اختبارات Worker باستخدام `node:test` دون مكتبات جديدة.

**Tech Stack:** React 19، React Router 7، Tailwind 4، Playwright، Cloudflare Worker، Node.js built-in test runner.

## Global Constraints

- الفرع الحالي هو `feat/android-production-banner`؛ لا إنشاء فرع آخر ولا تعديل النسخة القديمة في `Documents/GitHub`.
- رابط المتجر الوحيد: `https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share`.
- مفتاح التخزين الجديد: `sard-android-production-banner-closed-at`.
- مدة الإخفاء: `30 * 24 * 60 * 60 * 1000` مللي ثانية.
- نص البانر: «تطبيق سرد لأندرويد متاح الآن على Google Play».
- زر البانر: «حمّل التطبيق».
- التسمية الوصولية: «حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)».
- لا تعديل لـ`src/App.jsx` أو الهيدر أو التنقل أو `src/index.css` أو تعريف المسار في `src/utils/routes.jsx`.
- الإبقاء على `/android` و`/android/` ودعم `/Android` دون حساسية لحالة الأحرف.
- الإبقاء على `public/app-screens/*` و`public/og-android.jpg` والمزايا واللقطات والمعرض دون تغيير.
- لا dependencies أو analytics أو تتبع أو نوافذ منبثقة.
- لا تعتمد الاختبارات على تحميل Google Play الحقيقي؛ تعترض الطلب محليًا.
- تبقى أسماء الملفات والمعرفات الداخلية `AndroidBeta*` و`ANDROID_BETA_*` كما هي لتقليل النطاق؛ كل النصوص الظاهرة تصبح Production.
- كل Commit يستخدم المؤلف `Claude <noreply@anthropic.com>` دون تغيير إعدادات Git الدائمة.
- لا دمج ولا Push ولا نشر للموقع أو Worker دون موافقة صريحة لاحقة.

## File Structure

| الملف | المسؤولية |
|---|---|
| `src/utils/android-beta.js` | رابط Play والمسار ونصوص البانر واسم رابط الفوتر |
| `src/components/common/AndroidBetaBanner.jsx` | البانر الخارجي والإخفاء المستقل |
| `src/components/common/AndroidBetaBanner.css` | خط Tajawal المحلي للبانر مع `font-display: optional` لمنع الحركة عند تبديل الخط |
| `src/content/android-beta-page.js` | محتوى Production المشترك بين React والزواحف |
| `src/pages/android/page.jsx` | عرض صفحة التحميل والمزايا والمعرض |
| `src/components/common/SiteFooter.jsx` | رابط صفحة تفاصيل التطبيق |
| `cloudflare-worker/seo-worker.js` | HTML وSitemap للزواحف |
| `cloudflare-worker/package.json` | دعم ES modules لاختبار Worker الفعلي |
| `cloudflare-worker/tests/android-production.mjs` | اختبارات HTML والميتا والروابط وSitemap |
| `tests/android-beta.spec.js` | اختبارات البانر والصفحة والتخزين واللقطات |
| `tests/android-beta.build.spec.js` | اختبارات الميتا ضد production build |

## Shared Interfaces

```js
export const ANDROID_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share";

export const ANDROID_PLAY_LINK_LABEL =
  "حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)";
```

يضاف إلى `ANDROID_BETA_PAGE`:

```js
download: {
  id: "download",
  heading: "حمّل سرد لأندرويد",
  text: "التطبيق متاح الآن للجميع على Google Play. حمّله على هاتفك وسجّل الدخول بالحساب نفسه لتصل إلى مكتبتك وقوائم قراءتك.",
  cta: "حمّل التطبيق من Google Play",
}
```

تستهلكه صفحة React والـWorker. بعد المهمة الرابعة لا يبقى مستهلك لـ`join` أو `testers` أو روابط الاتصال القديمة.

---

### Task 1: رابط Production المباشر في البانر والعرض المتجاوب

**Files:**
- Modify: `src/utils/android-beta.js`
- Modify: `src/components/common/AndroidBetaBanner.jsx`
- Modify: `tests/android-beta.spec.js`

**Interfaces:**
- Consumes: البنية الحالية للبانر وارتفاعه المحجوز.
- Produces: `ANDROID_PLAY_URL` و`ANDROID_PLAY_LINK_LABEL` للمهمات التالية.

- [ ] **Step 1: إعداد البيئة وكتابة الاختبار الفاشل**

شغّل `npm ci` من جذر المشروع، وثبّت Chromium عند الحاجة بـ`npx playwright install chromium`.

في `tests/android-beta.spec.js` أضف:

```js
/* global Buffer, process */
```

```js
const PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share";
const PLAY_LINK_LABEL =
  "حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)";
const BANNER_TEXT =
  "تطبيق سرد لأندرويد متاح الآن على Google Play";
const SCREENS_DIR = process.env.ANDROID_PRODUCTION_SCREENS_DIR;

const screenshot = async (
  page,
  name,
  { locator, label = page.viewportSize().width } = {}
) => {
  if (!SCREENS_DIR) return;
  const path = `${SCREENS_DIR}/${name}-${label}.png`;
  await (locator
    ? locator.screenshot({ path })
    : page.screenshot({ path, fullPage: true }));
};
```

اجعل حلقة العرض الحالية:

```js
for (const width of [320, 390, 1440]) {
```

أعد تسمية الاختبار الرئيسي إلى `production banner opens Google Play directly in a new tab` واستخدم:

```js
const bar = banner(page);
await expect(bar).toBeVisible();

const link = bar.getByRole("link", { name: PLAY_LINK_LABEL });
await expect(link).toHaveAttribute("href", PLAY_URL);
await expect(link).toHaveAttribute("target", "_blank");
await expect(link).toHaveAttribute("rel", "noopener noreferrer");
await expect(link).toHaveText(`${BANNER_TEXT}حمّل التطبيق`);
await screenshot(page, "home-banner", { locator: bar });

await page.context().route(PLAY_URL, (route) =>
  route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<!doctype html><title>Google Play test</title>",
  })
);

const popupPromise = page.waitForEvent("popup");
await link.click();
const popup = await popupPromise;
await expect(popup).toHaveURL(PLAY_URL);
await expect(page).toHaveURL("/home");
await popup.close();

const keyboardPopupPromise = page.waitForEvent("popup");
await link.focus();
await page.keyboard.press("Enter");
const keyboardPopup = await keyboardPopupPromise;
await expect(keyboardPopup).toHaveURL(PLAY_URL);
await expect(page).toHaveURL("/home");
await keyboardPopup.close();
```

احتفظ باختبارات الارتفاع و`data-nosnippet` وغياب العناوين والمسارات `/android` و`/android/` و`/Android`. احذف فقط النقر الداخلي القديم إلى `/android`.

أضف اختبار التكبير:

```js
test("production banner stays usable at 200 percent zoom", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 720,
    height: 450,
    deviceScaleFactor: 2,
    mobile: false,
    screenWidth: 1440,
    screenHeight: 900,
  });

  await mockApi(page);
  await page.goto("/home");

  const bar = banner(page);
  const link = bar.getByRole("link", { name: PLAY_LINK_LABEL });
  const close = bar.getByRole("button", { name: "إخفاء الإعلان" });

  await expect(bar).toBeVisible();
  await expect(link).toBeVisible();
  await expect(close).toBeVisible();
  await expect(link).toHaveAttribute("href", PLAY_URL);
  expect(await sidewaysOverflow(page)).toBe(0);

  const linkBox = await link.boundingBox();
  const closeBox = await close.boundingBox();
  const overlaps = !(
    linkBox.x + linkBox.width <= closeBox.x ||
    closeBox.x + closeBox.width <= linkBox.x ||
    linkBox.y + linkBox.height <= closeBox.y ||
    closeBox.y + closeBox.height <= linkBox.y
  );
  expect(overlaps).toBe(false);
  await screenshot(page, "home-banner", { label: "200-percent" });
});
```

- [ ] **Step 2: إثبات الفشل**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line -g "production banner opens Google Play directly|production banner stays usable"
```

المتوقع: FAIL لأن الرابط الحالي داخلي ولا يحمل التسمية الجديدة ولا يفتح تبويبًا جديدًا.

- [ ] **Step 3: التنفيذ الأدنى**

في `src/utils/android-beta.js`:

```js
export const ANDROID_BETA_PATH = "/android";

export const ANDROID_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share";

export const ANDROID_PLAY_LINK_LABEL =
  "حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)";

export const isAndroidBetaPath = (path) => {
  const normalized = path.toLowerCase();
  return normalized === ANDROID_BETA_PATH || normalized === `${ANDROID_BETA_PATH}/`;
};

export const ANDROID_BETA_BANNER = {
  label: "تطبيق سرد لأندرويد",
  text: "تطبيق سرد لأندرويد متاح الآن على Google Play",
  button: "حمّل التطبيق",
  close: "إخفاء الإعلان",
};
```

اترك `ANDROID_BETA_NAME` ومفتاح الإخفاء للمهمة الثانية.

في `src/components/common/AndroidBetaBanner.jsx` احذف `Link` وأبقِ `useLocation`، واستورد:

```jsx
import {
  ANDROID_BETA_BANNER,
  ANDROID_PLAY_LINK_LABEL,
  ANDROID_PLAY_URL,
  isAndroidBetaPath,
} from "../../utils/android-beta";
```

استخدم:

```jsx
if (closed || isAndroidBetaPath(pathname)) return null;
```

واستبدل `Link` بـ:

```jsx
<a
  href={ANDROID_PLAY_URL}
  target="_blank"
  rel="noopener noreferrer"
  aria-label={ANDROID_PLAY_LINK_LABEL}
  className="group flex h-full min-w-0 flex-1 items-center gap-3 rounded-md sm:mx-auto sm:max-w-lg focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#4A9EFF]"
>
  <Smartphone className="hidden h-5 w-5 flex-shrink-0 text-[#4A9EFF] sm:block" aria-hidden="true" />
  <span className="min-w-0 flex-1 line-clamp-2 text-[13px] leading-5 text-balance text-gray-100 sm:line-clamp-1 sm:text-sm">
    {ANDROID_BETA_BANNER.text}
  </span>
  <span className="flex-shrink-0 whitespace-nowrap rounded-full bg-[#4A9EFF] px-3 py-1 text-[13px] leading-5 noto-sans-arabic-bold text-white transition-colors group-hover:bg-[#3A8EEF]">
    {ANDROID_BETA_BANNER.button}
  </span>
</a>
```

- [ ] **Step 4: إثبات النجاح**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line -g "production banner opens Google Play directly|production banner stays usable"
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line
```

المتوقع: PASS، بما فيه 320 و390 و1440 والتكبير.

- [ ] **Step 5: Commit**

```bash
git add src/utils/android-beta.js src/components/common/AndroidBetaBanner.jsx tests/android-beta.spec.js
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -m "feat: link Android launch banner to Google Play"
```

---

### Task 2: فصل إخفاء Production عن Beta

**Files:**
- Modify: `src/components/common/AndroidBetaBanner.jsx`
- Modify: `tests/android-beta.spec.js`

**Interfaces:**
- Consumes: البانر الخارجي من Task 1.
- Produces: مفتاح إخفاء Production المستقل.

- [ ] **Step 1: كتابة الاختبار الفاشل**

استبدل تعريف المفتاح وأضف القديم:

```js
const CLOSED_KEY = "sard-android-production-banner-closed-at";
const LEGACY_CLOSED_KEY = "sard-android-beta-banner-closed-at";
```

أضف داخل حلقة viewport:

```js
test("production banner ignores the beta dismissal", async ({ page }) => {
  await page.goto("/home");
  await page.evaluate(
    ([legacyKey, productionKey]) => {
      localStorage.setItem(legacyKey, String(Date.now()));
      localStorage.removeItem(productionKey);
    },
    [LEGACY_CLOSED_KEY, CLOSED_KEY]
  );

  await page.reload();
  await expect(banner(page)).toBeVisible();
  await banner(page).getByRole("button", { name: "إخفاء الإعلان" }).click();
  await expect(page.locator("#site-banner")).toHaveCount(0);

  const productionClosedAt = Number(
    await page.evaluate((key) => localStorage.getItem(key), CLOSED_KEY)
  );
  expect(productionClosedAt).toBeGreaterThan(0);

  const legacyValue = await page.evaluate(
    (key) => localStorage.getItem(key),
    LEGACY_CLOSED_KEY
  );
  expect(Number(legacyValue)).toBeGreaterThan(0);
});
```

تغطي الاختبارات الحالية بعد تغيير `CLOSED_KEY`: الإخفاء الفوري والاستمرار بعد Reload وعبر الصفحات و29 يومًا وانتهاء 31 يومًا والقيم غير الرقمية و`SecurityError`.

- [ ] **Step 2: إثبات الفشل**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line -g "production banner ignores the beta dismissal|closing lasts about 30 days|stays closed after a reload"
```

المتوقع: FAIL لأن المفتاح القديم ما زال مستخدمًا.

- [ ] **Step 3: التنفيذ الأدنى**

```js
const DISMISSED_KEY = "sard-android-production-banner-closed-at";
```

لا يُحذف المفتاح القديم ولا يُقرأ ولا تُنسخ قيمته.

- [ ] **Step 4: إثبات النجاح**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line -g "production banner ignores the beta dismissal|closing lasts about 30 days|stays closed after a reload"
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line
```

المتوقع: PASS لجميع الحالات.

- [ ] **Step 5: Commit**

```bash
git add src/components/common/AndroidBetaBanner.jsx tests/android-beta.spec.js
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -m "fix: separate production banner dismissal from beta"
```

---

### Task 3: صفحة `/android` والفوتر والميتا كمحتوى Production

**Files:**
- Modify: `src/utils/android-beta.js`
- Modify: `src/content/android-beta-page.js`
- Modify: `src/pages/android/page.jsx`
- Modify: `src/components/common/SiteFooter.jsx`
- Create during review fix: `src/components/common/AndroidBetaBanner.css`
- Modify: `tests/android-beta.spec.js`
- Modify: `tests/android-beta.build.spec.js`

**Interfaces:**
- Consumes: `ANDROID_PLAY_URL` و`ANDROID_PLAY_LINK_LABEL`.
- Produces: `ANDROID_BETA_PAGE.download` ونسخة React النهائية. تبقى `join` و`testers` وقنوات الاتصال مؤقتًا للـWorker حتى Task 4، لكن React لا يعرضها.

- [ ] **Step 1: كتابة الاختبارات الفاشلة**

استخدم:

```js
const ANDROID_NAME = "حمّل تطبيق سرد لأندرويد";
const PAGE_TITLE = "تطبيق سرد لأندرويد — متاح الآن على Google Play";
const HERO_TEXT =
  "اقرأ رواياتك المفضلة في تطبيق سرد لأندرويد — متاح الآن للجميع على Google Play.";
const DOWNLOAD_TEXT =
  "التطبيق متاح الآن للجميع على Google Play. حمّله على هاتفك وسجّل الدخول بالحساب نفسه لتصل إلى مكتبتك وقوائم قراءتك.";
const FAQ = [
  ["هل التطبيق مجاني؟", "نعم."],
  ["هل يوجد لآيفون؟", "ليس بعد، قريبًا."],
  ["هل حسابي هو نفسه؟", "نعم، نفس حسابك على الموقع."],
];
```

في اختبار الصفحة تحقق من:

```js
await expect(page).toHaveTitle(PAGE_TITLE);
await expect(main.locator("h1")).toHaveText("سرد على هاتفك");
await expect(main.getByText(HERO_TEXT, { exact: true })).toBeVisible();

const storeLinks = main.getByRole("link", { name: PLAY_LINK_LABEL });
await expect(storeLinks).toHaveCount(2);
for (const link of await storeLinks.all()) {
  await expect(link).toHaveAttribute("href", PLAY_URL);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(link).toContainText("حمّل التطبيق من Google Play");
}

const download = page.locator("#download");
await expect(download.getByRole("heading", { level: 2 })).toHaveText("حمّل سرد لأندرويد");
await expect(download.getByText(DOWNLOAD_TEXT, { exact: true })).toBeVisible();
await expect(page.locator("#join")).toHaveCount(0);
await expect(page.locator('a[href^="mailto:"], a[href^="https://wa.me/"]')).toHaveCount(0);
await expect(main).not.toContainText("ما نطلبه من المختبِرين");
await expect(main).not.toContainText("14 يومًا");
await expect(main).not.toContainText("بريد Google");
await expect(main).not.toContainText("متى يصبح متاحًا للجميع؟");

const faq = main.locator("section").filter({
  has: page.getByRole("heading", { level: 2, name: "أسئلة شائعة" }),
});
await expect(faq.locator("h3")).toHaveText(FAQ.map(([question]) => question));
await expect(faq.locator("h3 + p")).toHaveText(FAQ.map(([, answer]) => answer));

const footerLink = page.getByRole("contentinfo").getByRole("link", { name: ANDROID_NAME });
await expect(footerLink).toHaveAttribute("href", "/android");
await expect(footerLink).toHaveAttribute("aria-current", "page");
await screenshot(page, "android-page");
```

استبدل اختبار التمرير إلى `#join` بفتح Hero في تبويب:

```js
await page.context().route(PLAY_URL, (route) =>
  route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Google Play test</title>" })
);
const popupPromise = page.waitForEvent("popup");
await storeLinks.first().click();
const popup = await popupPromise;
await expect(popup).toHaveURL(PLAY_URL);
await expect(page).toHaveURL("/android");
await popup.close();
```

احتفظ بكل assertions الخاصة بالمزايا الست والصور الست والمعرض. أضف:

```js
test("android production page stays usable at 200 percent zoom", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 720,
    height: 450,
    deviceScaleFactor: 2,
    mobile: false,
    screenWidth: 1440,
    screenHeight: 900,
  });
  await mockApi(page);
  await page.goto("/android");
  await expect(page.locator("main h1")).toHaveText("سرد على هاتفك");
  await expect(page.locator("main").getByRole("link", { name: PLAY_LINK_LABEL })).toHaveCount(2);
  expect(await sidewaysOverflow(page)).toBe(0);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await screenshot(page, "android-page", { label: "200-percent" });
});
```

في `tests/android-beta.build.spec.js` استخدم:

```js
const TITLE = "تطبيق سرد لأندرويد — متاح الآن على Google Play";
const DESCRIPTION =
  "حمّل تطبيق سرد لأندرويد من Google Play: قراءة مريحة وبلا إنترنت، ومشاركة الاقتباسات كصور، وإشعارات الفصول الجديدة، مع مكتبتك وحسابك نفسهما على الموقع.";

await expect(meta("name", "description")).toHaveAttribute("content", DESCRIPTION);
await expect(meta("property", "og:description")).toHaveAttribute("content", DESCRIPTION);
await expect(meta("name", "twitter:description")).toHaveAttribute("content", DESCRIPTION);
```

- [ ] **Step 2: إثبات الفشل**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line -g "/android: every section|android production page stays usable"
npx playwright test tests/android-beta.build.spec.js --project=chromium-build --reporter=line -g "its own title"
```

المتوقع: FAIL بسبب العنوان القديم و`#join` وواتساب والبريد والمختبِرين والوصف القديم.

- [ ] **Step 3: التنفيذ المحدد**

في `src/utils/android-beta.js`:

```js
export const ANDROID_BETA_NAME = "حمّل تطبيق سرد لأندرويد";
```

في `src/content/android-beta-page.js`:

```js
title: "تطبيق سرد لأندرويد — متاح الآن على Google Play",
description:
  "حمّل تطبيق سرد لأندرويد من Google Play: قراءة مريحة وبلا إنترنت، ومشاركة الاقتباسات كصور، وإشعارات الفصول الجديدة، مع مكتبتك وحسابك نفسهما على الموقع.",

hero: {
  title: "سرد على هاتفك",
  text: "اقرأ رواياتك المفضلة في تطبيق سرد لأندرويد — متاح الآن للجميع على Google Play.",
  cta: "حمّل التطبيق من Google Play",
  image: {
    ...image("hero", 1600, 900, [800, 1200, 1600]),
    alt: HERO_ALT,
  },
},

download: {
  id: "download",
  heading: "حمّل سرد لأندرويد",
  text: "التطبيق متاح الآن للجميع على Google Play. حمّله على هاتفك وسجّل الدخول بالحساب نفسه لتصل إلى مكتبتك وقوائم قراءتك.",
  cta: "حمّل التطبيق من Google Play",
},

faq: {
  heading: "أسئلة شائعة",
  items: [
    { question: "هل التطبيق مجاني؟", answer: "نعم." },
    { question: "هل يوجد لآيفون؟", answer: "ليس بعد، قريبًا." },
    { question: "هل حسابي هو نفسه؟", answer: "نعم، نفس حسابك على الموقع." },
  ],
},
```

اترك `shareImage` و`features` و`gallery` كما هي.

في `src/pages/android/page.jsx` احذف `ArrowDown` و`BookOpenCheck` و`CalendarCheck` و`Mail` و`MessageSquareHeart` و`FaWhatsapp` و`TESTER_ICONS`، وأضف `Download` من `lucide-react`. استورد `ANDROID_PLAY_URL` و`ANDROID_PLAY_LINK_LABEL` واستخدم:

```js
const { hero, features, download, faq } = PAGE;
```

رابط Hero:

```jsx
<a
  href={ANDROID_PLAY_URL}
  target="_blank"
  rel="noopener noreferrer"
  aria-label={ANDROID_PLAY_LINK_LABEL}
  className={`${buttonClass} mt-8 bg-[#4A9EFF] text-white hover:bg-[#3A8EEF]`}
>
  {hero.cta}
  <Download className="h-5 w-5" aria-hidden="true" />
</a>
```

قسم التحميل بدل `#join`:

```jsx
<section id={download.id} aria-labelledby="android-download" className={`${sectionClass} scroll-mt-4`}>
  <div className="rounded-3xl border border-[#4A9EFF]/40 bg-gradient-to-b from-[#4A9EFF]/10 to-[#2C2C2C]/60 p-6 md:p-10">
    <h2 id="android-download" className={headingClass}>{download.heading}</h2>
    <p className="mt-4 max-w-3xl text-lg leading-8 text-gray-200">{download.text}</p>
    <a
      href={ANDROID_PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ANDROID_PLAY_LINK_LABEL}
      className={`${buttonClass} mt-8 bg-[#4A9EFF] text-white hover:bg-[#3A8EEF]`}
    >
      <Download className="h-5 w-5" aria-hidden="true" />
      {download.cta}
    </a>
  </div>
</section>
```

احذف قسم `testers` كاملًا، واترك Gallery والمزايا والصور والهيدر والفوتر. في `SiteFooter.jsx` غيّر التعليق فقط ليصف صفحة تفاصيل التطبيق؛ الاسم يأتي من `ANDROID_BETA_NAME` ويبقى `to={ANDROID_BETA_PATH}`.

أثناء مراجعة القبول ثبت أن Tajawal 400 العامل عبر `font-display: swap` يسبب حركة subpixel في نص البانر. عولج السبب بملف `AndroidBetaBanner.css` مخصص للبانر يستخدم ملفات Tajawal المحلية نفسها مع `font-display: optional`، دون تغيير `index.css` أو إضافة Tolerance أو إضعاف assertion. نجح الاختبار المركز 30/30 ثم build spec كامل 8/8.

- [ ] **Step 4: إثبات النجاح**

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line
npx playwright test tests/android-beta.build.spec.js --project=chromium-build --reporter=line
```

المتوقع: PASS لرابطَي Play والميتا والفوتر والصور ومنع layout shift.

- [ ] **Step 5: Commit**

```bash
git add src/utils/android-beta.js src/content/android-beta-page.js src/pages/android/page.jsx src/components/common/SiteFooter.jsx tests/android-beta.spec.js tests/android-beta.build.spec.js
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -m "feat: publish Android production download page"
```

---

### Task 4: تحديث SEO worker واختبار مخرجاته الفعلية

**Files:**
- Modify: `cloudflare-worker/package.json`
- Modify: `cloudflare-worker/seo-worker.js`
- Modify: `src/content/android-beta-page.js`
- Create: `cloudflare-worker/tests/android-production.mjs`

**Interfaces:**
- Consumes: `ANDROID_BETA_PAGE.download` و`ANDROID_PLAY_URL`.
- Produces: HTML إنتاجي وحذف واجهات Beta القديمة واختبار Sitemap.

- [ ] **Step 1: كتابة الاختبار الفاشل**

في `cloudflare-worker/package.json` غيّر:

```json
"type": "module"
```

أنشئ `cloudflare-worker/tests/android-production.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../seo-worker.js";
import { ANDROID_BETA_NAME, ANDROID_PLAY_URL } from "../../src/utils/android-beta.js";
import { ANDROID_BETA_PAGE as PAGE } from "../../src/content/android-beta-page.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

Object.defineProperty(globalThis, "caches", {
  configurable: true,
  value: {
    default: { match: async () => undefined, put: async () => undefined },
  },
});

const crawler = (path) =>
  worker.fetch(
    new Request(`${SITE}${path}`, { headers: { "User-Agent": GOOGLEBOT } }),
    { API_URL: "https://api.test" },
    { waitUntil() {} }
  );

test("Android crawler HTML contains only production content and direct Play links", async () => {
  for (const path of ["/android", "/android/", "/Android"]) {
    const response = await crawler(path);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    assert.ok(html.includes(`<title>${PAGE.title}</title>`));
    assert.ok(html.includes(`<meta name="description" content="${PAGE.description}">`));
    assert.ok(html.includes(`<meta property="og:title" content="${PAGE.title}">`));
    assert.ok(html.includes(`<meta property="og:description" content="${PAGE.description}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/android">`));
    assert.ok(html.includes(`<meta property="og:image" content="${SITE}/og-android.jpg">`));
    assert.ok(html.includes(`<h1>${PAGE.hero.title}</h1>`));
    assert.ok(html.includes(PAGE.hero.text));
    assert.ok(html.includes(PAGE.download.heading));
    assert.ok(html.includes(PAGE.download.text));
    assert.ok(html.includes(`<footer>`));
    assert.ok(html.includes(`<a href="/android">${ANDROID_BETA_NAME}</a>`));

    const playHref = `href="${ANDROID_PLAY_URL.replaceAll("&", "&amp;")}"`;
    assert.equal(html.split(playHref).length - 1, 2);

    for (const legacy of [
      "انضم إلى المختبِرين",
      "كيف تنضم إلى التجربة؟",
      "ما نطلبه من المختبِرين",
      "14 يومًا",
      "بريد Google",
      "راسلنا على واتساب",
      "راسلنا بالبريد",
      "متى يصبح متاحًا للجميع؟",
      "wa.me",
      "mailto:",
    ]) {
      assert.equal(html.includes(legacy), false, legacy);
    }

    for (const image of [
      "/app-screens/hero-1600.webp",
      "/app-screens/01-home-668.webp",
      "/app-screens/02-novel-668.webp",
      "/app-screens/03-reader-668.webp",
      "/app-screens/04-quote-668.webp",
      "/app-screens/05-library-668.webp",
      "/app-screens/06-gifts-668.webp",
    ]) {
      assert.ok(html.includes(image), image);
    }
  }
});

test("sitemap keeps the Android production page", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/seo/sitemap") return Response.json([]);
    if (url.pathname === "/api/genre") return Response.json([]);
    throw new Error(`Unexpected API request: ${url}`);
  };
  try {
    const response = await crawler("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.ok(xml.includes(`<loc>${SITE}/android</loc>`));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
```

- [ ] **Step 2: إثبات الفشل**

```bash
node cloudflare-worker/build-legal-pages.mjs
node --test cloudflare-worker/tests/android-production.mjs
```

المتوقع: FAIL لغياب روابط Play وبقاء واتساب والبريد والمختبِرين. اختبار Sitemap يمر كحارس ضد حذف المسار.

- [ ] **Step 3: التنفيذ المحدد**

في `cloudflare-worker/seo-worker.js` استورد:

```js
import {
  ANDROID_BETA_NAME,
  ANDROID_BETA_PATH,
  ANDROID_PLAY_URL,
  isAndroidBetaPath,
} from "../src/utils/android-beta.js";
import { ANDROID_BETA_PAGE } from "../src/content/android-beta-page.js";
```

احذف استيراد `EMAIL_URL` و`SUPPORT_EMAIL` و`WHATSAPP_NUMBER` و`WHATSAPP_URL`. داخل renderer:

```js
const { hero, features, gallery, download, faq } = page;
```

رابط Hero:

```js
<p><a href="${escapeHtml(ANDROID_PLAY_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hero.cta)}</a></p>
```

قسم التحميل:

```js
<section id="${download.id}">
  <h2>${escapeHtml(download.heading)}</h2>
  <p>${escapeHtml(download.text)}</p>
  <p><a href="${escapeHtml(ANDROID_PLAY_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(download.cta)}</a></p>
</section>
```

احذف `#join` وروابط الاتصال وقسم `testers`. اترك المزايا والمعرض وFAQ والميتا والـbreadcrumbs والفوتر، وأبقِ في Sitemap:

```js
{ loc: `${SITE}${ANDROID_BETA_PATH}`, priority: "0.5" },
```

في `src/content/android-beta-page.js` احذف `WHATSAPP_NUMBER` و`SUPPORT_EMAIL` و`WHATSAPP_MESSAGE` و`EMAIL_SUBJECT` و`WHATSAPP_URL` و`EMAIL_URL` وخاصيتي `join` و`testers`.

- [ ] **Step 4: إثبات النجاح**

```bash
node cloudflare-worker/build-legal-pages.mjs
node --test cloudflare-worker/tests/android-production.mjs
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line
npx playwright test tests/android-beta.build.spec.js --project=chromium-build --reporter=line
```

المتوقع: نجاح اختبارَي Worker واختبارات React، ورابطا Play في كل صيغة من المسار، وبقاء Sitemap.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-worker/package.json cloudflare-worker/seo-worker.js cloudflare-worker/tests/android-production.mjs src/content/android-beta-page.js
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -m "feat: serve Android production content to crawlers"
```

---

## Subagent Execution Order

التنفيذ تسلسلي لأن المهام 1 و2 و3 تتشارك `tests/android-beta.spec.js`، والمهمتان 3 و4 تتشاركان ملف المحتوى:

1. Subagent منفذ لكل مهمة، يقرأ مهمته والقيود العامة وCLAUDE.md وينفذ TDD وCommit.
2. مراجع مستقل بعد كل مهمة يفحص diff ونتائج الأوامر، ولا يبدأ التالي قبل إغلاق Critical وImportant.
3. مراجع نهائي مستقل للفرع كاملًا من أول تغيير حتى HEAD.
4. مراجع بصري مستقل يفتح اللقطات الفعلية ولا يكتفي بنتائج Playwright.

## Visual Verification

```bash
mkdir -p .superpowers/sdd/final-screens
ANDROID_PRODUCTION_SCREENS_DIR=.superpowers/sdd/final-screens npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line --workers=2
```

اللقطات المطلوبة:

```text
.superpowers/sdd/final-screens/home-banner-320.png
.superpowers/sdd/final-screens/home-banner-390.png
.superpowers/sdd/final-screens/home-banner-1440.png
.superpowers/sdd/final-screens/home-banner-200-percent.png
.superpowers/sdd/final-screens/android-page-320.png
.superpowers/sdd/final-screens/android-page-390.png
.superpowers/sdd/final-screens/android-page-1440.png
.superpowers/sdd/final-screens/android-page-200-percent.png
```

يفحص المراجع: العربية وRTL، وعدم تداخل النص والأزرار، وعدم التمرير الأفقي خارج المعرض، ووضوح رابطَي Play، وثبات الهيدر والصور، والفوتر. اختبار CDP يتحقق من إعادة التدفق والكثافة ولا يُدّعى أنه Zoom يدوي. عند استخدام CDP يجب أن يتم الالتقاط عبر جلسة CDP نفسها التي تلقت `Emulation.setDeviceMetricsOverride`؛ الالتقاط عبر جلسة Playwright الأصلية أنتج قصًا مصطنعًا. كما أن ظهور شريط التنقل الثابت فوق محتوى وسط `fullPage` artifact لموضع أول Viewport؛ تحقق المراجع من صور Viewport بعد التمرير ونهاية الصفحة في `.superpowers/sdd/visual-investigation` واعتمدها دون تعديل إنتاج.

## Final Verification Gate

```bash
npx playwright test tests/android-beta.spec.js --project=chromium --reporter=line
npx playwright test tests/android-beta.build.spec.js --project=chromium-build --reporter=line
node cloudflare-worker/build-legal-pages.mjs
node --test cloudflare-worker/tests/android-production.mjs
npm run build
git diff --check
npx eslint src/components/common/AndroidBetaBanner.jsx src/utils/android-beta.js src/content/android-beta-page.js src/pages/android/page.jsx src/components/common/SiteFooter.jsx cloudflare-worker/seo-worker.js cloudflare-worker/tests/android-production.mjs tests/android-beta.spec.js tests/android-beta.build.spec.js
npm run lint
```

أي خطأ في ملف معدل يمنع التسليم. أخطاء الملفات القديمة خارج النطاق تسجل كما هي ولا تصلح ضمن المهمة.

تحقق من غياب رسائل Beta باستخدام أداة Grep، لا `rg` عبر shell، على الملفات المعدلة للأنماط:

```text
انضم إلى المختبِرين|كيف تنضم إلى التجربة؟|ما نطلبه من المختبِرين|14 يومًا|بريد Google|راسلنا على واتساب|راسلنا بالبريد|متى يصبح متاحًا للجميع؟|wa\.me|mailto:
```

المتوقع: لا نتائج في مسارات التشغيل المعدلة.

للفحص المحلي للـWorker يمكن تشغيل `npx wrangler dev --local --port 8787` مؤقتًا ثم إيقافه قبل التسليم، وفحص `/android?nocache=20261211` و`/sitemap.xml?nocache=20261211` كـGooglebot. لا Deploy.

## Final Independent Review

يراجع Subagent مستقل: مطابقة المواصفة، جودة الكود، الرابط الكامل و`pcampaignid`، و`target` و`rel` والتسمية الوصولية، والتبويب الجديد، وعدم قراءة مفتاح Beta، ومدة 30 يومًا والتخزين المعطل، واستثناءات المسار، وثبات الهيدر والصور، وتطابق React وWorker، وSitemap، وعدم إضافة dependencies أو analytics، وعدم وجود `dist` أو `.wrangler` أو لقطات في Commits. تصلح الملاحظات المؤكدة وتعاد الاختبارات والمراجعة. لا دمج ولا Push ولا نشر ضمن التنفيذ.
