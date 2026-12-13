import { expect, test } from "@playwright/test";
import { MY_LISTS, setSession } from "./fixtures/api.js";
import { HOME_NOVELS, READING_PROGRESS } from "./fixtures/home.js";
import {
  VARIANTS,
  badLinks,
  contextOptions,
  expectClean,
  expectDocument,
  expectNoHorizontalScroll,
  expectOneH1,
  focused,
  preparePage,
  revealDeferred,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phase 1A, the home (docs/design/page-inventory.md §5.0 and "Phase 1A"). C4 screenshots in four variants (the home
// follows the theme now: no longer legacy) plus 768 and 1024, C5 a clean console, C7 one h1, C8 real links, C10 the
// rails and sheets by keyboard, C11 reduced motion, C12 touch targets, and the phase's own checks: the featured heading,
// no rotation, every featured novel still linked, the LCP cover eager and high priority with every other image lazy,
// independent sections (a failed one says so, an empty one is hidden), the sign-in and add-to-list sheets.

const TOKEN = "sard-auth-token";
const H1 = "اكتشف الروايات العربية على سرد";
const FEATURED = "رواية الأسبوع المميزة";
const API = "https://api-sareed.runasp.net";

const novelHref = (novel) => `/novel/${novel.slug}`;

const signIn = async (context, baseURL, session = {}) => {
  setSession(session);
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/**
 * Loads the home and waits until every section has its data. `before` runs on the page as it loads (images still with
 * their own loading attributes); then the deferred blocks are painted and every image loaded for the screenshot.
 */
const openHome = async (page, before) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: FEATURED })).toBeVisible();
  await page.waitForLoadState("networkidle");
  if (before) await before();
  await revealDeferred(page);
  await settle(page);
};

/** Every <img> in <main>: its loading attributes, and whether it is the featured cover. */
const mainImages = (page) =>
  page.locator("main img").evaluateAll((nodes) =>
    nodes.map((img) => ({
      loading: img.getAttribute("loading"),
      priority: img.getAttribute("fetchpriority"),
      width: img.getAttribute("width"),
      height: img.getAttribute("height"),
      inHero: Boolean(img.closest("article")) && img.closest("a")?.getAttribute("aria-hidden") === "true",
    }))
  );

/** The hrefs of the novel links in <main>, in page order. */
const novelLinks = (page) =>
  page.locator('main a[href^="/novel/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")));

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 and the phase's checks, in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`home at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("guest: every section, one h1, real links, the LCP cover first, clean", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      let images = [];
      await openHome(page, async () => {
        images = await mainImages(page);
      });
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe(H1);

      // The sections in the app's order, the featured one first.
      const sections = await page.locator("main h2").allTextContents();
      expect(sections.slice(0, 3)).toEqual([FEATURED, "مختارات لك", "الأكثر رواجًا"]);
      const headings = await page.locator("main h2, main h3").allTextContents();
      for (const title of ["الأكثر رواجًا", "وصل حديثًا", "تصفّح حسب النوع", "الأعلى على الإطلاق", "تعرّف على سرد"]) {
        expect(headings, title).toContain(title);
      }
      expect(headings.some((text) => /^(الأكثر رواجًا في|الأفضل تقييمًا في|نجوم صاعدة في) /.test(text))).toBe(true);
      // No «أكمل القراءة» for a guest.
      expect(headings).not.toContain("أكمل القراءة");

      // The featured card: the week's top novel, its title a link, «ابدأ القراءة» to the same page.
      const hero = page.locator("main article").first();
      await expect(hero.getByRole("heading", { level: 3 })).toHaveText(HOME_NOVELS[0].title);
      await expect(hero.getByRole("link", { name: "ابدأ القراءة" })).toHaveAttribute("href", novelHref(HOME_NOVELS[0]));

      // Every link is real; every novel tile is an <a href="/novel/…">; the week's top six (the old rotating
      // carousel) are all still on the page.
      expect(await badLinks(page), "links without a real href").toEqual([]);
      const links = await novelLinks(page);
      for (const novel of HOME_NOVELS.slice(0, 6)) expect(links, novel.title).toContain(novelHref(novel));
      expect(links.length).toBeGreaterThan(40);
      await expect(page.locator('main a[href^="/genre/"]').first()).toBeVisible();
      for (const path of ["/earnings", "/authorsbenefits", "/metwekpeida"]) {
        await expect(page.locator(`main a[href="${path}"]`)).toHaveCount(1);
      }

      // The LCP image: the featured cover, eager, high priority, a fixed 2:3 box; every other image is lazy.
      expect(images.length).toBeGreaterThan(40);
      const heroImages = images.filter((img) => img.inHero);
      expect(heroImages).toEqual([{ loading: "eager", priority: "high", width: "320", height: "480", inHero: true }]);
      expect(images.filter((img) => !img.inHero).every((img) => img.loading === "lazy" && !img.priority)).toBe(true);
      const coverBox = await hero.locator("img").first().evaluate((img) => {
        const box = img.parentElement.getBoundingClientRect();
        return Math.round((box.width / box.height) * 1000) / 1000;
      });
      expect(coverBox).toBeCloseTo(2 / 3, 2);

      // No rotation: the featured card is the same a few seconds later.
      await page.waitForTimeout(phone ? 1500 : 500);
      await expect(hero.getByRole("heading", { level: 3 })).toHaveText(HOME_NOVELS[0].title);

      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44 in the page").toEqual([]);
      await screenshot(page, `homepage-${variant.name}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `homepage-${variant.name}-top`, { fullPage: false });
      expectClean(guard);
    });

    test("member reading three novels: «أكمل القراءة» with progress, picks without them", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { reading: true });
      const guard = await preparePage(page, baseURL);
      await openHome(page);
      await expectDocument(page, variant.theme);
      const shelf = page.getByRole("region", { name: "أكمل القراءة" });
      await expect(shelf).toBeVisible();
      const tiles = shelf.locator("li a");
      await expect(tiles).toHaveCount(READING_PROGRESS.length);
      for (const [index, item] of READING_PROGRESS.entries()) {
        await expect(tiles.nth(index)).toHaveAttribute("href", `/novel/${item.slug}/chapter/${item.lastReadChapterId}`);
        await expect(tiles.nth(index)).toContainText(`الفصل ${item.lastReadChapterNumber} من ${item.totalChapters}`);
      }
      await expect(shelf.locator('[role="progressbar"]')).toHaveCount(READING_PROGRESS.length);
      // «مختارات لك» leaves out what she is reading.
      const picks = await page
        .getByRole("group", { name: "مختارات لك" })
        .locator("a")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      for (const item of READING_PROGRESS) expect(picks).not.toContain(`/novel/${item.slug}`);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44 in the page").toEqual([]);
      await screenshot(page, `homepage-member-${variant.name}`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Spot checks where the layout changes: 768 (the cover beside the text, the inline search) and 1024 (the desktop header).

for (const width of [768, 1024]) {
  test.describe(`home at ${width}`, () => {
    test.use(contextOptions({ width, height: 1024, theme: "dark" }));
    test(`spot check at ${width}: no horizontal scroll, clean`, async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await openHome(page);
      await expectNoHorizontalScroll(page);
      expect(await expectOneH1(page)).toBe(H1);
      await screenshot(page, `homepage-${width}-dark`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// C10: the rails and the sheets by keyboard.

test.describe("home by keyboard", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark

  test("a rail: its arrow buttons are focusable and scroll it; Tab into it scrolls the focused tile into view", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await openHome(page);
    const rail = page.getByRole("region", { name: "الأكثر رواجًا", exact: true });
    const list = rail.locator("ul");
    const previous = rail.getByRole("button", { name: "السابق" });
    const next = rail.getByRole("button", { name: "التالي" });
    await rail.scrollIntoViewIfNeeded();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
    expect(await list.evaluate((element) => element.scrollLeft)).toBe(0);

    await next.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => list.evaluate((element) => Math.abs(element.scrollLeft))).toBeGreaterThan(300);
    await expect(previous).toBeEnabled();
    await previous.focus();
    await page.keyboard.press("Space");
    await expect.poll(() => list.evaluate((element) => Math.abs(element.scrollLeft))).toBeLessThan(2);

    // Tab from the next button walks the tiles; the last one tabbed to is scrolled into view.
    await next.focus();
    for (let index = 0; index < 10; index += 1) await page.keyboard.press("Tab");
    const active = await focused(page);
    expect(active.tag).toBe("a");
    const inView = await page.evaluate(() => {
      const element = document.activeElement;
      const box = element.getBoundingClientRect();
      const list = element.closest("ul").getBoundingClientRect();
      return box.left >= list.left - 1 && box.right <= list.right + 1;
    });
    expect(inView, "the focused tile is inside the visible part of the rail").toBe(true);
    expect(await list.evaluate((element) => Math.abs(element.scrollLeft))).toBeGreaterThan(0);
    expectClean(guard);
  });

  test("guest: «أضف إلى قائمة قراءة» opens the sign-in sheet; Escape closes it and gives focus back", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await openHome(page);
    const add = page.getByRole("button", { name: "أضف إلى قائمة قراءة" });
    await add.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("لإضافة الرواية إلى قائمة القراءة");
    await expect(sheet.getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
    await expect(sheet.getByRole("link", { name: "إنشاء حساب جديد" })).toHaveAttribute("href", "/register");
    expect((await focused(page)).inDialog).toBe(true);
    await screenshot(page, "homepage-auth-sheet-1440", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    expect((await focused(page)).name).toBe("أضف إلى قائمة قراءة");
    expectClean(guard);
  });

  test("member: add the featured novel to a list, and make a new list from the sheet (writes mocked)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const writes = [];
    // The writes, answered here (the harness refuses every non-GET to the API).
    await page.route(`${API}/api/readinglist/*/novels/*`, (route) => {
      writes.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await page.route(`${API}/api/readinglist`, (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      writes.push("POST /api/readinglist");
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: "7a1c2e3f-0000-4000-8000-000000000003", name: "قائمة جديدة للاختبار" }),
      });
    });
    await openHome(page);

    await page.getByRole("button", { name: "أضف إلى قائمة قراءة" }).click();
    const sheet = page.getByRole("dialog", { name: "إضافة إلى قائمة قراءة" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("radio")).toHaveCount(MY_LISTS.length);
    const add = sheet.getByRole("button", { name: "إضافة", exact: true });
    await expect(add).toBeDisabled();
    await expect(sheet).toContainText("اختر قائمة لتضيف إليها الرواية.");
    await screenshot(page, "homepage-list-sheet-1440", { fullPage: false });

    // A new list, from the sheet: the create sheet opens over it, focus in its name field.
    await sheet.getByRole("button", { name: "قائمة جديدة" }).click();
    const create = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
    await expect(create).toBeVisible();
    await expect(create.getByRole("textbox", { name: "اسم القائمة" })).toBeFocused();
    await create.getByRole("button", { name: "إنشاء القائمة" }).click();
    await expect(create.getByText("اكتب اسم القائمة.")).toBeVisible();
    await create.getByRole("textbox", { name: "اسم القائمة" }).fill("قائمة جديدة للاختبار");
    await screenshot(page, "homepage-create-list-sheet-1440", { fullPage: false });
    await create.getByRole("button", { name: "إنشاء القائمة" }).click();
    await expect(create).toBeHidden();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم إنشاء القائمة" })).toBeVisible();

    // Choose a list and add.
    await sheet.getByRole("radio", { name: new RegExp(MY_LISTS[0].name) }).check();
    await expect(add).toBeEnabled();
    await add.click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تمت إضافة الرواية" })).toBeVisible();
    expect(writes).toEqual([
      "POST /api/readinglist",
      `POST /api/readinglist/${MY_LISTS[0].id}/novels/${HOME_NOVELS[0].id}`,
    ]);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Sections are independent: a failed one says so and retries, an empty one is hidden, the rest load.

test.describe("home sections fail and empty on their own", () => {
  test.use(contextOptions(VARIANTS[0])); // 390 dark

  test("trending fails: the featured card says so and retries; new arrivals empty: hidden", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    let trendingFails = true;
    await page.route(`${API}/api/rankings/site-wide/Trending*`, (route) =>
      trendingFails
        ? route.fulfill({ status: 503, contentType: "application/json", body: "{}" })
        : route.fallback()
    );
    await page.route(`${API}/api/rankings/site-wide/NewArrivals*`, (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [], totalPages: 0 }) })
    );
    await page.goto("/");
    const featured = page.getByRole("region", { name: FEATURED });
    await expect(featured.getByRole("alert")).toContainText("تعذّر التحميل", { timeout: 15000 });
    await expect(page.getByRole("heading", { name: FEATURED })).toBeVisible();
    await revealDeferred(page);
    await settle(page);
    await expect(page.getByRole("heading", { name: "وصل حديثًا" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "الأعلى على الإطلاق" })).toBeVisible();
    await screenshot(page, "homepage-trending-failed-390");

    trendingFails = false;
    await featured.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(featured.getByRole("heading", { level: 3 })).toHaveText(HOME_NOVELS[0].title);
    // The app logs the failed requests (503) itself; nothing else may reach the console.
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503/.test(line)));
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion: the rail jumps instead of sliding, the sheet appears without its slide.

test.describe("home with reduced motion", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("rails scroll instantly and sheets don't slide", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
    await openHome(page);
    const rail = page.getByRole("region", { name: "الأكثر رواجًا", exact: true });
    await rail.scrollIntoViewIfNeeded();
    const list = rail.locator("ul");
    await rail.getByRole("button", { name: "التالي" }).click();
    // No smooth scrolling: the new position is there in the next frame.
    const position = await list.evaluate(
      (element) => new Promise((resolve) => requestAnimationFrame(() => resolve(Math.abs(element.scrollLeft))))
    );
    expect(position).toBeGreaterThan(300);
    expect(await list.evaluate((element) => Math.abs(element.scrollLeft))).toBe(position);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: "أضف إلى قائمة قراءة" }).click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    const longest = await page.evaluate(() =>
      Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
    );
    expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
    // No skeleton shimmers once loaded, and none would animate (the skeleton utility stops under reduced motion).
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    expectClean(guard);
  });
});
