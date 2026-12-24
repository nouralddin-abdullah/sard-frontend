/* global Buffer, process */
import { test, expect } from "@playwright/test";

// The production Android app: the banner above every page but /android, and the app's download page. The texts below
// are typed here rather than imported, so a changed text or link fails. The API is mocked, so this runs without a
// backend. The page's meta tags and layout shifts are checked against a production build (android-beta.build.spec.js).

const API = "https://api-sareed.runasp.net";

const PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share";
const PLAY_LINK_LABEL =
  "حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)";
const ANDROID_NAME = "حمّل تطبيق سرد لأندرويد";
const PAGE_TITLE = "تطبيق سرد لقراءة الروايات العربية — حمّله لأندرويد";
const HERO_TEXT =
  "اقرأ رواياتك المفضلة في تطبيق سرد لأندرويد — متاح الآن للجميع على Google Play.";
const DOWNLOAD_TEXT =
  "التطبيق متاح الآن للجميع على Google Play. حمّله على هاتفك وسجّل الدخول بالحساب نفسه لتصل إلى مكتبتك وقوائم قراءتك.";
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

const CLOSED_KEY = "sard-android-production-banner-closed-at";
const LEGACY_CLOSED_KEY = "sard-android-beta-banner-closed-at";
const DAY = 24 * 60 * 60 * 1000;

const FEATURES = [
  "قراءة مريحة: خط عربي واضح، وحجم وتباعد تختاره، وخلفية فاتحة أو ورقية أو داكنة، وتكمل من حيث توقفت.",
  "القراءة بلا إنترنت: نزّل الفصول واقرأها في أي مكان.",
  "«أكمل القراءة» على الشاشة الرئيسية للهاتف (ويدجت).",
  "شارك اقتباسًا كصورة جميلة مع أصدقائك، بتصميمات وخلفيات تختارها.",
  "إشعارات الفصول الجديدة والردود والهدايا، وتذكير يومي بالقراءة إن أردت.",
  "مكتبتك وقوائم قراءتك، والتعليقات والمراجعات، والهدايا مع رسالة للكاتب.",
];
const FAQ = [
  ["هل التطبيق مجاني؟", "نعم."],
  ["هل يوجد لآيفون؟", "ليس بعد، قريبًا."],
  ["هل حسابي هو نفسه؟", "نعم، نفس حسابك على الموقع."],
];
const SCREENSHOTS = ["01-home", "02-novel", "03-reader", "04-quote", "05-library", "06-gifts"];

// A novel and a chapter, for the chapter reader.
const NOVEL = {
  id: "7a1c0e2b-1111-4111-8111-000000000001",
  slug: "7a1c0-ظل-الأمير",
  title: "ظل الأمير",
  genresList: [{ id: 1, name: "Fantasy", slug: "fantasy" }],
  coverImageUrl: "https://images.test/cover.png",
  summary: "رواية تجريبية عن أمير يعيش في الظل.",
  status: "Ongoing",
  chapterCount: 1,
  isDraft: false,
  author: { id: "6f1c2a4e-0000-4000-8000-000000000002", userName: "author1", displayName: "كاتبة الرواية", profilePhoto: null },
};
const CHAPTER = {
  id: "c0000000-0000-4000-8000-000000000001",
  novelId: NOVEL.id,
  title: "الفصل الأول: البداية",
  status: "Published",
  createdAt: "2026-09-01T08:00:00",
  publishedAt: "2026-09-01T08:00:00Z",
  isLocked: false,
  commentsCount: 0,
  paragraphs: Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, content: `فقرة ${i + 1}: كان الليل طويلاً، والمطر يطرق النوافذ بإصرار.`, commentsCount: 0 })),
};
const CHAPTER_PATH = `/novel/${NOVEL.slug}/chapter/${CHAPTER.id}`;

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const mockApi = async (page) => {
  const json = (route, body, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await page.route(/^https:\/\/images\.test\//, (route) => route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
  await page.route(`${API}/**`, (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path === "/api/competition") return json(route, []);
    if (path === `/api/novel/${NOVEL.slug}`) return json(route, NOVEL);
    if (path === `/api/novel/${NOVEL.id}/chapter`) return json(route, [CHAPTER]);
    if (path === `/api/novel/${NOVEL.id}/chapter/${CHAPTER.id}`) return json(route, CHAPTER);
    return json(route, {}, 404);
  });
};

/** Fails the test on any uncaught error in the page. */
const watchErrors = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

const banner = (page) => page.getByRole("complementary", { name: "تطبيق سرد لأندرويد" });

// Above 0, the page scrolls sideways. Pages on the design tokens keep a scrollbar gutter (theme.css), which headless
// Chromium leaves empty, so their content is narrower than the viewport and this is negative: still no sideways scroll
// (the home is one of them since Phase 1A; /android and the legal pages since Phase 6A), hence the checks below are
// "at most 0".
const sidewaysOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [320, 390, 1440]) {
  const phone = width < 600;

  test.describe(`Android beta at ${width}px`, () => {
    test.use({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone });

    test.beforeEach(async ({ page }) => {
      await mockApi(page);
    });

    test("production banner opens Google Play directly in a new tab", async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto("/");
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
      await expect(page).toHaveURL("/");
      await popup.close();

      const keyboardPopupPromise = page.waitForEvent("popup");
      await link.focus();
      await page.keyboard.press("Enter");
      const keyboardPopup = await keyboardPopupPromise;
      await expect(keyboardPopup).toHaveURL(PLAY_URL);
      await expect(page).toHaveURL("/");
      await keyboardPopup.close();

      await expect(bar).toHaveAttribute("data-nosnippet", "");
      // Not a heading, and holding none: it must not be the first heading text a crawler reads.
      await expect(bar.locator("h1, h2, h3, h4, h5, h6")).toHaveCount(0);
      await expect(bar.locator("xpath=ancestor::*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6]")).toHaveCount(0);
      // At the very top, as tall as it was made (two lines on a phone), and nothing wider than the screen.
      const box = await bar.boundingBox();
      expect(box.y).toBe(0);
      expect(box.height).toBe(phone ? 56 : 44);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      // The phone's bottom navigation stays clear of it.
      if (phone) {
        const nav = await page.locator("nav.fixed.bottom-0").boundingBox();
        expect(nav.y).toBeGreaterThan(box.y + box.height);
      }

      await page.goto("/privacy");
      await expect(banner(page)).toBeVisible();

      for (const path of ["/android", "/android/", "/Android"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: "سرد على هاتفك" })).toBeVisible();
        await expect(page.locator("#site-banner")).toHaveCount(0);
      }

      // Closing it hides it at once, remembers when, and it stays closed on the next load and on other pages.
      await page.goto("/");
      const before = Date.now();
      await banner(page).getByRole("button", { name: "إخفاء الإعلان" }).click();
      await expect(page.locator("#site-banner")).toHaveCount(0);
      const closedAt = Number(await page.evaluate((key) => localStorage.getItem(key), CLOSED_KEY));
      expect(closedAt).toBeGreaterThanOrEqual(before);
      expect(closedAt).toBeLessThanOrEqual(Date.now());

      // Records whether the banner is ever in the page, from the first byte of the next loads.
      await page.addInitScript(() => {
        window.__bannerSeen = false;
        new MutationObserver(() => {
          if (document.getElementById("site-banner")) window.__bannerSeen = true;
        }).observe(document, { childList: true, subtree: true });
      });
      await page.reload();
      await expect(page.locator("main").first()).toBeVisible();
      expect(await page.evaluate(() => window.__bannerSeen)).toBe(false);
      await page.goto("/privacy");
      await expect(page.locator("main article h1")).toBeVisible();
      expect(await page.evaluate(() => window.__bannerSeen)).toBe(false);
      expect(errors).toEqual([]);
    });

    test("production banner ignores the beta dismissal", async ({ page }) => {
      await page.goto("/");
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

    test("closing lasts about 30 days, and a page without storage still shows and closes the banner", async ({ page, context }) => {
      await page.goto("/privacy");
      await expect(banner(page)).toBeVisible();
      const closeAgo = (days) => page.evaluate(([key, at]) => localStorage.setItem(key, String(at)), [CLOSED_KEY, Date.now() - days * DAY]);

      await closeAgo(29);
      await page.reload();
      await expect(page.locator("main article h1")).toBeVisible();
      await expect(page.locator("#site-banner")).toHaveCount(0);

      await closeAgo(31);
      await page.reload();
      await expect(banner(page)).toBeVisible();

      await page.evaluate((key) => localStorage.setItem(key, "not a time"), CLOSED_KEY);
      await page.reload();
      await expect(banner(page)).toBeVisible();

      // Storage that throws (blocked site data): the banner shows, and closing it still hides it.
      const blocked = await context.newPage();
      await mockApi(blocked);
      const errors = watchErrors(blocked);
      await blocked.addInitScript(() => {
        const refuse = () => {
          throw new DOMException("The operation is insecure.", "SecurityError");
        };
        Storage.prototype.getItem = refuse;
        Storage.prototype.setItem = refuse;
      });
      await blocked.goto("/privacy");
      await expect(banner(blocked)).toBeVisible();
      await banner(blocked).getByRole("button", { name: "إخفاء الإعلان" }).click();
      await expect(blocked.locator("#site-banner")).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test("the banner sits above the pages' own top bars, which stick once it scrolls away", async ({ page }) => {
      const bannerHeight = phone ? 56 : 44;

      // The chapter reader's bar: below the banner, then at the top of the screen.
      await page.goto(CHAPTER_PATH);
      await expect(page.getByRole("heading", { level: 1, name: CHAPTER.title })).toBeVisible();
      const readerBar = page.locator("div.sticky.top-0").first();
      expect((await readerBar.boundingBox()).y).toBe(bannerHeight);
      const title = await page.getByRole("heading", { level: 1, name: CHAPTER.title }).boundingBox();
      const bar = await readerBar.boundingBox();
      expect(title.y).toBeGreaterThanOrEqual(bar.y + bar.height);
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect.poll(async () => (await readerBar.boundingBox()).y).toBe(0);
      expect((await banner(page).boundingBox()).y).toBeLessThan(-bannerHeight);

      // The writer pages' bar: the site header since Phase 6B (the standard layout), sticky like the rest.
      await page.goto("/authorsbenefits");
      const authorsBar = page.locator("[data-site-header]");
      await expect(authorsBar).toBeVisible();
      expect((await authorsBar.boundingBox()).y).toBe(bannerHeight);
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect.poll(async () => (await authorsBar.boundingBox()).y).toBe(0);

      // The wiki guide's bar: the site header since Phase 6B (the standard layout; it was a full-screen box of its own),
      // below the banner, and at the top once the banner is closed, like the rest.
      await page.goto("/metwekpeida");
      const guideBar = page.locator("[data-site-header]");
      await expect(guideBar).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: "مرحباً بك في ويكبيديا سرد" })).toBeVisible();
      expect((await guideBar.boundingBox()).y).toBe(bannerHeight);
      await banner(page).getByRole("button", { name: "إخفاء الإعلان" }).click();
      await expect.poll(async () => (await guideBar.boundingBox()).y).toBe(0);
    });

    test("/android: every section, with the owner's texts, sized pictures and exact links", async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto("/android");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page).toHaveTitle(PAGE_TITLE);

      // Hero: the title, the line, a Google Play link, and the one picture that loads at once.
      const main = page.locator("main");
      await expect(main.locator("h1")).toHaveCount(1);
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

      const hero = main.locator("img").first();
      await expect(hero).toHaveAttribute("src", "/app-screens/hero-1600.webp");
      await expect(hero).toHaveAttribute("srcset", /hero-800\.webp 800w, .*hero-1200\.webp 1200w, .*hero-1600\.webp 1600w/);
      await expect(hero).toHaveAttribute("width", "1600");
      await expect(hero).toHaveAttribute("height", "900");
      await expect(hero).toHaveAttribute("fetchpriority", "high");
      expect(await hero.getAttribute("loading")).toBeNull();
      await expect.poll(() => hero.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);

      // What's in the app: six items, each with its icon.
      const features = main.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "ماذا في التطبيق؟" }) });
      await expect(features.locator("li")).toHaveText(FEATURES);
      for (const item of await features.locator("li").all()) {
        await expect(item.locator("svg")).toHaveCount(1);
      }

      // The screenshots: six, lazy, each with its size and caption.
      const gallery = page.getByRole("region", { name: "صور من التطبيق" });
      await expect(gallery.locator("figure")).toHaveCount(6);
      const shots = gallery.locator("img");
      for (const [i, name] of SCREENSHOTS.entries()) {
        const shot = shots.nth(i);
        await expect(shot).toHaveAttribute("src", `/app-screens/${name}-668.webp`);
        await expect(shot).toHaveAttribute("srcset", `/app-screens/${name}-334.webp 334w, /app-screens/${name}-668.webp 668w`);
        await expect(shot).toHaveAttribute("width", "668");
        await expect(shot).toHaveAttribute("height", "1293");
        await expect(shot).toHaveAttribute("loading", "lazy");
        await expect(shot).toHaveAttribute("alt", /^تطبيق سرد لأندرويد: .+/);
      }
      await expect(gallery.locator("figcaption")).toHaveText([
        "الشاشة الرئيسية",
        "صفحة الرواية",
        "القارئ وقائمة تحديد النص",
        "مشاركة اقتباس كصورة",
        "المكتبة",
        "الداعمون ورسائل الهدايا",
      ]);

      // Production download: the store is open to everyone, with no tester or contact content left in React.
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

      // The hero opens Google Play in a new tab and leaves this page in place.
      await page.context().route(PLAY_URL, (route) =>
        route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Google Play test</title>" })
      );
      const popupPromise = page.waitForEvent("popup");
      await storeLinks.first().click();
      const popup = await popupPromise;
      await expect(popup).toHaveURL(PLAY_URL);
      await expect(page).toHaveURL("/android");
      await popup.close();

      // The footer links here.
      const footerLink = page.getByRole("contentinfo").getByRole("link", { name: ANDROID_NAME });
      await expect(footerLink).toHaveAttribute("href", "/android");
      await expect(footerLink).toHaveAttribute("aria-current", "page");
      await screenshot(page, "android-page");
      expect(errors).toEqual([]);
    });

    test("no page scrolls sideways; the screenshots do", async ({ page }) => {
      for (const path of ["/android", "/about", "/privacy"]) {
        await page.goto(path);
        const ready = path === "/about"
          ? page.getByRole("heading", { level: 1, name: /اكتشف عالماً من/ })
          : page.locator("main").first();
        await expect(ready).toBeVisible();
        expect(await sidewaysOverflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      }

      await page.goto("/android");
      const gallery = page.getByRole("region", { name: "صور من التطبيق" });
      await gallery.scrollIntoViewIfNeeded();
      await expect(gallery).toHaveCSS("scroll-snap-type", "x mandatory");
      expect(await gallery.evaluate((box) => box.scrollWidth > box.clientWidth)).toBe(true);
      const scrolled = () => gallery.evaluate((box) => box.scrollLeft);
      expect(await scrolled()).toBe(0);

      if (phone) {
        // A finger swipe from left to right shows the next screenshots (right to left, scrollLeft goes negative).
        const box = await gallery.boundingBox();
        const client = await page.context().newCDPSession(page);
        const y = Math.round(box.y + box.height / 2);
        const x = Math.round(box.x + box.width * 0.3);
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let step = 1; step <= 8; step++) {
          await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + step * 20, y }] });
        }
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect.poll(scrolled).toBeLessThan(-100);
      } else {
        // On a desktop the arrows move it, and turn off at either end.
        const previous = page.getByRole("button", { name: "الصور السابقة" });
        const next = page.getByRole("button", { name: "الصور التالية" });
        await expect(previous).toBeDisabled();
        await next.click();
        await expect.poll(scrolled).toBeLessThan(-100);
        await expect(previous).toBeEnabled();
        await expect(async () => {
          await next.click();
          await expect(next).toBeDisabled({ timeout: 1000 });
        }).toPass();
        await previous.click();
        await expect(next).toBeEnabled();
      }
      expect(await page.evaluate(() => window.scrollX)).toBe(0);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);

      // The lazy screenshots do load inside the row: the first on sight, the last once the row is at its end.
      const loaded = (img) => img.evaluate((el) => el.complete && el.naturalWidth > 0);
      const shots = gallery.locator("img");
      await expect.poll(() => loaded(shots.first())).toBe(true);
      await gallery.evaluate((box) => box.scrollTo({ left: -box.scrollWidth }));
      await expect.poll(() => loaded(shots.last())).toBe(true);
    });
  });
}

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
  await page.goto("/");

  const bar = banner(page);
  const link = bar.getByRole("link", { name: PLAY_LINK_LABEL });
  const close = bar.getByRole("button", { name: "إخفاء الإعلان" });

  await expect(bar).toBeVisible();
  await expect(link).toBeVisible();
  await expect(close).toBeVisible();
  await expect(link).toHaveAttribute("href", PLAY_URL);
  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);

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
  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await screenshot(page, "android-page", { label: "200-percent" });
});
