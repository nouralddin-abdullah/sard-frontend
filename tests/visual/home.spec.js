import { expect, test } from "@playwright/test";
import { dailyFeatured, featuredDay } from "../../src/pages/home/home-composition.js";
import { setSession } from "./fixtures/api.js";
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

// Phase 1A, the home (docs/design/page-inventory.md §5.0 and "Phase 1A"), and 1A-b. C4 screenshots in four variants
// (the home follows the theme now: no longer legacy) plus 768 and 1024, C5 a clean console, C7 one h1, C8 real links,
// C10 the rails by keyboard, C11 reduced motion, C12 touch targets, and the phase's own checks: «مميزة اليوم» (six
// novels a day, seeded by the date, each a real link, none repeated in the picks or the trending shelf, nothing moving
// by itself, every card reached by Tab and by the arrows), the LCP image eager and high priority with every image below
// the first screen lazy, and independent sections (a failed one says so, an empty one is hidden). The add-to-list and
// sign-in sheets, which the home no longer opens, are checked on the novel page (reading-lists.spec.js).

const TOKEN = "sard-auth-token";
const H1 = "اكتشف الروايات العربية على سرد";
const FEATURED = "مميزة اليوم";
const API = "https://api-sareed.runasp.net";
const REASONS = { trending: "الأكثر رواجًا", new: "جديدة", rising: "صاعدة", topRated: "الأعلى تقييمًا" };

// The two lists the fixtures serve (fixtures/api.js): trending in fixture order, the new arrivals reversed.
const TRENDING = HOME_NOVELS.slice(0, 26);
const NEW_ARRIVALS = [...HOME_NOVELS].reverse().slice(0, 12);

/** The day's featured set as the page computes it, for today and for yesterday (a run that crosses midnight, Riyadh). */
const expectedFeatured = () => {
  const today = featuredDay();
  return [today, today - 1].map((day) =>
    dailyFeatured({ trending: TRENDING, newArrivals: NEW_ARRIVALS }, day).map(({ novel, reason }) => ({
      href: `/novel/${novel.slug}`,
      title: novel.title,
      reason: REASONS[reason],
    }))
  );
};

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

/**
 * Every <img> in <main>: its loading attributes and where it is: `featured` (its card's index in «مميزة اليوم») or
 * `picksTall` (the index of the picks group whose tall cover it is: 0 is the page's LCP image).
 */
const mainImages = (page) =>
  page.locator("main img").evaluateAll((nodes) => {
    const tall = [...document.querySelectorAll('main [role="group"][aria-label="مختارات لك"] > ul > li:first-child img')];
    return nodes.map((img) => {
      const section = img.closest("section");
      const inFeatured = section?.querySelector("h2")?.textContent === "مميزة اليوم";
      const item = img.closest("li");
      return {
        loading: img.getAttribute("loading"),
        priority: img.getAttribute("fetchpriority"),
        featured: inFeatured && item ? [...item.parentElement.children].indexOf(item) : null,
        picksTall: tall.includes(img) ? tall.indexOf(img) : null,
      };
    });
  });

/** The cards of «مميزة اليوم»: href, accessible name (the title) and the reason in its pill. */
const featuredCards = (page) =>
  page
    .getByRole("region", { name: FEATURED })
    .locator("li > a")
    .evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute("href"),
        title: document.getElementById(link.getAttribute("aria-labelledby"))?.textContent.trim(),
        reason: document.getElementById(link.getAttribute("aria-describedby").split(" ")[0])?.textContent.trim(),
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

      // «مميزة اليوم»: the day's six novels, as home-composition.js picks them for the date, each card one real link
      // named by its title and saying why it is featured.
      const cards = await featuredCards(page);
      expect(cards).toHaveLength(6);
      const [today, yesterday] = expectedFeatured();
      expect([today, yesterday]).toContainEqual(cards);
      expect(new Set(cards.map((card) => card.href)).size).toBe(6);

      // Every link is real; every novel tile is an <a href="/novel/…">. The featured novels are not repeated in the
      // picks or the trending shelf under them.
      expect(await badLinks(page), "links without a real href").toEqual([]);
      const links = await novelLinks(page);
      expect(links.length).toBeGreaterThan(40);
      const hrefsIn = (locator) => locator.locator('a[href^="/novel/"]').evaluateAll((all) => all.map((a) => a.getAttribute("href")));
      const below = [
        ...(await hrefsIn(page.getByRole("group", { name: "مختارات لك" }))),
        ...(await hrefsIn(page.getByRole("region", { name: "الأكثر رواجًا", exact: true }))),
      ];
      for (const card of cards) expect(below, card.title).not.toContain(card.href);
      await expect(page.locator('main a[href^="/genre/"]').first()).toBeVisible();
      for (const path of ["/earnings", "/authorsbenefits", "/metwekpeida"]) {
        await expect(page.locator(`main a[href="${path}"]`)).toHaveCount(1);
      }

      // The LCP image: the picks' first tall cover, eager and high priority; the second tall cover (beside it from lg)
      // eager at normal priority, and the first three featured covers (a desktop's first screen) too. Every other
      // image lazy.
      expect(images.length).toBeGreaterThan(40);
      expect(images.filter((img) => img.picksTall !== null).map((img) => [img.picksTall, img.loading, img.priority])).toEqual([
        [0, "eager", "high"],
        [1, "eager", null],
      ]);
      const featuredImages = images.filter((img) => img.featured !== null);
      expect(featuredImages.map((img) => [img.featured, img.loading, img.priority])).toEqual(
        [0, 1, 2, 3, 4, 5].map((index) => [index, index < 3 ? "eager" : "lazy", null])
      );
      const rest = images.filter((img) => img.picksTall === null && img.featured === null);
      expect(rest.every((img) => img.loading === "lazy" && !img.priority)).toBe(true);
      // The covers keep their 2:3 box.
      const coverBox = await page
        .getByRole("region", { name: FEATURED })
        .locator("img")
        .first()
        .evaluate((img) => {
          const box = img.parentElement.getBoundingClientRect();
          return Math.round((box.width / box.height) * 1000) / 1000;
        });
      expect(coverBox).toBeCloseTo(2 / 3, 2);

      // Nothing moves by itself: the rail is where it was a few seconds later, with the same cards.
      const railList = page.getByRole("region", { name: FEATURED }).locator("ul");
      const position = await railList.evaluate((element) => element.scrollLeft);
      await page.waitForTimeout(phone ? 1500 : 500);
      expect(await railList.evaluate((element) => element.scrollLeft)).toBe(position);
      expect(await featuredCards(page)).toEqual(cards);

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
// C10: the rails by keyboard.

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

  test("«مميزة اليوم»: the arrows scroll it, and Tab reaches every card in order, each brought fully into view", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await openHome(page);
    const rail = page.getByRole("region", { name: FEATURED });
    const list = rail.locator("ul");
    const next = rail.getByRole("button", { name: "التالي" });
    const previous = rail.getByRole("button", { name: "السابق" });
    await expect(previous).toBeDisabled();
    await next.click();
    await expect.poll(() => list.evaluate((element) => Math.abs(element.scrollLeft))).toBeGreaterThan(300);
    await previous.click();
    await expect.poll(() => list.evaluate((element) => Math.abs(element.scrollLeft))).toBeLessThan(2);

    const cards = await featuredCards(page);
    await next.focus();
    for (const card of cards) {
      await page.keyboard.press("Tab");
      await expect(page.locator(":focus")).toHaveAttribute("href", card.href);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const box = document.activeElement.getBoundingClientRect();
            const port = document.activeElement.closest("ul").getBoundingClientRect();
            return box.left >= port.left - 1 && box.right <= port.right + 1;
          })
        )
        .toBe(true);
    }
    await screenshot(page, "homepage-featured-focus-1440", { locator: rail, margin: 8 });
    expectClean(guard);
  });
});

test.describe("home by keyboard on a phone", () => {
  test.use(contextOptions(VARIANTS[0])); // 390 dark

  test("«مميزة اليوم»: Tab reaches all six cards, each scrolled fully into view, its focus ring uncut", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await openHome(page);
    const cards = await featuredCards(page);
    // From the page's start: Tab until the first card has focus.
    await page.evaluate(() => window.scrollTo(0, 0));
    for (let index = 0; index < 40; index += 1) {
      await page.keyboard.press("Tab");
      if ((await page.locator(":focus").getAttribute("href")) === cards[0].href) break;
    }
    for (const [index, card] of cards.entries()) {
      if (index) await page.keyboard.press("Tab");
      await expect(page.locator(":focus")).toHaveAttribute("href", card.href);
      // Fully inside the rail, with room for the 2px ring and its 2px offset on both sides.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const box = document.activeElement.getBoundingClientRect();
            const port = document.activeElement.closest("ul").getBoundingClientRect();
            return box.left - 4 >= port.left - 0.5 && box.right + 4 <= port.right + 0.5;
          })
        )
        .toBe(true);
    }
    await screenshot(page, "homepage-featured-focus-390", {
      locator: page.getByRole("region", { name: FEATURED }),
      margin: 8,
    });
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Sections are independent: a failed one says so and retries, an empty one is hidden, the rest load.

test.describe("home sections fail and empty on their own", () => {
  test.use(contextOptions(VARIANTS[0])); // 390 dark

  test("trending fails and new arrivals are empty: «مميزة اليوم» says so and retries; the empty shelf is hidden", async ({ page, baseURL }) => {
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
    // Featured from the trending list alone now (the new arrivals are still empty).
    await expect(featured.locator("li > a")).toHaveCount(6);
    const hrefs = await featured.locator("li > a").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    for (const href of hrefs) expect(TRENDING.map((novel) => `/novel/${novel.slug}`)).toContain(href);
    // The app logs the failed requests (503) itself; nothing else may reach the console.
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503/.test(line)));
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion: the rails jump instead of sliding, and nothing animates (the sheets: reading-lists.spec.js).

test.describe("home with reduced motion", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("rails scroll instantly and nothing animates", async ({ page, baseURL }) => {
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
    const longest = await page.evaluate(() =>
      Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
    );
    expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
    // No skeleton shimmers once loaded, and none would animate (the skeleton utility stops under reduced motion).
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    expectClean(guard);
  });
});
