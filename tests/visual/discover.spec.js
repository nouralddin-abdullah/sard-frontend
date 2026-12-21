import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { API, DISCOVER_NOVELS, LEADERS, MY_ID, SUPPORTERS, discoverApi, discoverState } from "./fixtures/discover.js";
import {
  VARIANTS,
  animationsDone,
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
import { completeNotListed, genreMostRead, genrePageIntro } from "../../src/utils/seo.js";
import { COVER_SIZES } from "../../src/ui/novel/cover-sizes.js";

// Phase 2A, the discover pages (docs/design/page-inventory.md §5.0 and "Phase 2A"): /search (the browse panel and the
// catalogue without a query, novels and people with one), /genre/:slug, /leaderboard and a novel's /supporters. C4
// screenshots in four variants (plus 768 and 1024), C5 a clean console, C7 one h1 with the old text, C8 real links,
// C10 keyboard (chip radio groups, the period, the result tabs, the filter sheet), C11 reduced motion, C12 touch
// targets, empty states, errors with retries, long lists, and the phase's own checks: the genre pagination keeps
// `sorting` and `completed` (page 1 has no `page`), rel prev/next, the first row of covers eager and the rest lazy, and
// /search keeps only ?q= in its URL. The head tags (canonical, robots) are checked on a build: tests/seo-meta.build.spec.js.
// The API is fixtures/discover.js (page.route); follow and unfollow are its only writes, recorded.

const TOKEN = "sard-auth-token";
const SLUG = "3f9a2-ظل-الأمير-الأخير"; // the seo-meta fixtures' novel
const SUPPORTERS_PATH = `/novel/${encodeURIComponent(SLUG)}/supporters`;
const NOVEL_TITLE = "ظل الأمير الأخير";

const signIn = async (context, baseURL) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Prepares the page with the discover fixtures; returns { guard, state }. */
const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await discoverApi(page, discoverState(overrides));
  return { guard, state };
};

/** Opens a path and waits for `ready` (a locator; a failure shows after the query's retries) and the network. */
const open = async (page, path, ready) => {
  await page.goto(path);
  if (ready) await expect(ready).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

/** Every <img> in the genre grid: its loading attributes and sizes, in order. */
const gridImages = (page) =>
  page.locator('main ul[aria-label^="روايات"] img').evaluateAll((images) =>
    images.map((img) => ({ loading: img.getAttribute("loading"), priority: img.getAttribute("fetchpriority"), sizes: img.getAttribute("sizes") }))
  );

const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => link.getAttribute("href")));

const shot = async (page, name) => {
  await revealDeferred(page);
  await settle(page);
  return screenshot(page, name);
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  const columns = phone ? 3 : 7;
  test.describe(`discover at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("/search without a query: the browse panel, then every novel with «عرض المزيد»", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe("اكتشف");
      await expect(page).toHaveTitle("البحث في الروايات | سرد");
      expect(await page.locator("main h2").filter({ visible: true }).allTextContents()).toEqual([
        "التصنيفات",
        "الأكثر رواجًا",
        "وصل حديثًا",
        "كل الروايات",
      ]);
      // Genres are link chips; the links: every novel (in the page), the leaderboard (no competition is on).
      expect(await hrefs(page.getByRole("group", { name: "التصنيفات" }).getByRole("link"))).toHaveLength(10);
      await expect(page.getByRole("group", { name: "التصنيفات" }).getByRole("link", { name: "فانتازيا" })).toHaveAttribute("href", "/genre/fantasy");
      expect(await hrefs(page.getByRole("list", { name: "المزيد للاستكشاف" }).getByRole("link"))).toEqual(["#all-novels", "/leaderboard"]);
      // The catalogue: 20 rows of 45, each one link to its novel, then «عرض المزيد».
      const rows = page.getByRole("list", { name: "كل الروايات" }).getByRole("listitem");
      await expect(rows).toHaveCount(20);
      await expect(page.getByText("45 رواية")).toBeVisible();
      await expect(rows.first().getByRole("link")).toHaveAttribute("href", `/novel/${encodeURIComponent(DISCOVER_NOVELS[0].slug)}`);
      await expect(page.getByRole("button", { name: "عرض المزيد" })).toBeVisible();
      expect(await badLinks(page), "links without a real href").toEqual([]);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44").toEqual([]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `discover-${variant.name}-top`, { fullPage: false });
      await shot(page, `discover-${variant.name}`);
      expectClean(guard);
    });

    test("/search?q=: novels, then the people tab with follow buttons", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, `/search?q=${encodeURIComponent("ظل")}`, page.getByRole("tab", { name: "روايات" }));
      expect(await expectOneH1(page)).toBe('نتائج البحث عن: "ظل"');
      await expect(page).toHaveTitle('نتائج البحث عن "ظل" | سرد');
      await expect(page.getByRole("searchbox").last()).toHaveValue("ظل");
      const novels = page.getByRole("list", { name: "روايات" }).getByRole("listitem");
      await expect(novels).toHaveCount(3);
      await expect(page.getByText("3 روايات")).toBeVisible();
      expect(await badLinks(page)).toEqual([]);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await shot(page, `discover-results-${variant.name}`);

      await page.getByRole("tab", { name: "أشخاص" }).click();
      const people = page.getByRole("list", { name: "أشخاص" }).getByRole("listitem");
      // «ظل» finds the twenty «قارئ ظل N».
      await expect(people).toHaveCount(20);
      await expect(page.getByText("20 شخصًا")).toBeVisible();
      await expect(people.first().getByRole("link")).toHaveAttribute("href", "/profile/reader5");
      await expect(people.first().getByRole("button", { name: "تابع" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      // Only ?q= in the URL, as before: the tab is the page's state.
      expect(new URL(page.url()).search).toBe(`?q=${encodeURIComponent("ظل")}`);
      await shot(page, `discover-people-${variant.name}`);
      expectClean(guard);
    });

    test("/genre/fantasy: breadcrumbs, the h1, the intro, sorts and statuses, the grid and page links", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      let images = [];
      await open(page, "/genre/fantasy", page.locator('main ul[aria-label="روايات فانتازيا"] li').first());
      images = await gridImages(page);
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe("فانتازيا");
      const crumbs = page.getByRole("navigation", { name: "مسار التنقل" });
      await expect(crumbs.getByRole("link", { name: "سرد" })).toHaveAttribute("href", "/");
      await expect(crumbs.locator('[aria-current="page"]')).toHaveText("روايات فانتازيا");
      await expect(page.getByText(genrePageIntro("فانتازيا"))).toBeVisible();
      await expect(page.getByRole("radiogroup", { name: "الترتيب" }).getByRole("radio", { name: "الأكثر شعبية" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByRole("radiogroup", { name: "الحالة" }).getByRole("radio", { name: "الكل" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByText("45 رواية")).toBeVisible();
      // 20 tiles, each one link; the first row eager, the rest lazy; covers sized for the grid.
      const tiles = page.locator('main ul[aria-label="روايات فانتازيا"] > li > a');
      await expect(tiles).toHaveCount(20);
      expect(images).toHaveLength(20);
      expect(images.map((img) => img.loading)).toEqual(images.map((_, index) => (index < columns ? "eager" : "lazy")));
      expect(images.every((img) => img.priority === null && img.sizes === COVER_SIZES.grid)).toBe(true);
      // Real page links: no page on page 1, rel=next on «التالي».
      const pager = page.getByRole("navigation", { name: "التنقل بين الصفحات" });
      await expect(pager.getByRole("link", { name: "التالي" })).toHaveAttribute("href", "/genre/fantasy?page=2");
      await expect(pager.getByRole("link", { name: "التالي" })).toHaveAttribute("rel", "next");
      // Under the intro, the sentence naming the genre's most read novels (from the grid's own list); under the page
      // links, the genre's newest novels (less those listed) and its complete ones, as the SEO worker shows them.
      const mostRead = genreMostRead("فانتازيا", DISCOVER_NOVELS.slice(0, 20));
      const sentence = page.locator("main p").filter({ hasText: mostRead.lead.trim() });
      await expect(sentence).toHaveText(`${mostRead.lead}${mostRead.novels.map((n) => `«${n.title}»`).join(" و")}.`);
      expect(await hrefs(sentence.getByRole("link"))).toEqual(mostRead.novels.map((n) => `/novel/${encodeURIComponent(n.slug)}`));
      const newest = page.getByRole("region", { name: "أحدث روايات فانتازيا" });
      await expect(newest.getByRole("link")).toHaveCount(6);
      const listed = await hrefs(tiles);
      for (const href of await hrefs(newest.getByRole("link"))) expect(listed).not.toContain(href);
      // The complete ones (the fixture's: every fourth from the second, and those complete already): the first eight of
      // the 28 asked for that the grid doesn't list, here the eight past page 1 (completeNotListed, as the worker).
      const completeShelf = page.getByRole("region", { name: "روايات فانتازيا مكتملة على سرد" });
      const completeNovels = DISCOVER_NOVELS.filter((novel, index) => index % 4 === 1 || novel.status === "Completed");
      const completeExpected = completeNotListed(completeNovels, DISCOVER_NOVELS.slice(0, 20));
      expect(completeExpected).toHaveLength(8);
      expect(await hrefs(completeShelf.getByRole("link"))).toEqual(completeExpected.map((n) => `/novel/${encodeURIComponent(n.slug)}`));
      for (const href of await hrefs(completeShelf.getByRole("link"))) expect(listed).not.toContain(href);
      expect(state.requests).toContain("/api/genre/fantasy/novels?PageNumber=1&PageSize=28&Sorting=popular&IsCompleted=true");
      expect(await badLinks(page)).toEqual([]);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `genre-${variant.name}-top`, { fullPage: false });
      await shot(page, `genre-${variant.name}`);
      expectClean(guard);
    });

    test("/genre/fantasy?page=2, sorted and filtered: the page links keep sorting and completed", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/genre/fantasy?page=2&sorting=newest&completed=false", page.locator("main ul li a").first());
      expect(await expectOneH1(page)).toBe("فانتازيا");
      expect(state.requests).toContain("/api/genre/fantasy/novels?PageNumber=2&PageSize=20&Sorting=newest&IsCompleted=false");
      await expect(page.getByRole("radio", { name: "الأحدث" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByRole("radio", { name: "مستمرة" })).toHaveAttribute("aria-checked", "true");
      const pager = page.getByRole("navigation", { name: "التنقل بين الصفحات" });
      await expect(pager.getByRole("link", { name: "السابق" })).toHaveAttribute("href", "/genre/fantasy?sorting=newest&completed=false");
      await expect(pager.getByRole("link", { name: "السابق" })).toHaveAttribute("rel", "prev");
      // Page 2: no sentence and no complete novels (the first page's), the newest novels still.
      await expect(page.getByText("أكثر روايات فانتازيا قراءة على سرد")).toHaveCount(0);
      await expect(page.getByRole("region", { name: "روايات فانتازيا مكتملة على سرد" })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "أحدث روايات فانتازيا" }).getByRole("link").first()).toBeVisible();
      if (!phone) {
        await expect(pager.getByRole("link", { name: "الصفحة 1", exact: true })).toHaveAttribute("href", "/genre/fantasy?sorting=newest&completed=false");
        await expect(pager.getByRole("link", { name: "الصفحة 2", exact: true })).toHaveAttribute("aria-current", "page");
      }
      await expectNoHorizontalScroll(page);
      await shot(page, `genre-page-2-filtered-${variant.name}`);
      expectClean(guard);
    });

    test("/leaderboard: all time first, the week empty; ranked rows to profiles", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/leaderboard", page.getByRole("list", { name: "المتصدرون: كل الأوقات" }));
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe("لوحة المتصدرين");
      const period = page.getByRole("radiogroup", { name: "الفترة" });
      await expect(period.getByRole("radio", { name: "كل الأوقات" })).toHaveAttribute("aria-checked", "true");
      const rows = page.getByRole("list", { name: "المتصدرون: كل الأوقات" }).getByRole("listitem");
      await expect(rows).toHaveCount(10);
      await expect(rows.first().getByRole("link")).toHaveAttribute("href", `/profile/${LEADERS[0].userName}`);
      await expect(rows.first()).toContainText("15,000 نقطة");
      await expect(rows.first()).toContainText("30 هدية");
      await expect(rows.first()).toContainText("المرتبة 1");
      expect(await badLinks(page)).toEqual([]);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await shot(page, `leaderboard-${variant.name}`);

      await period.getByRole("radio", { name: "هذا الأسبوع" }).click();
      await expect(page.getByText("لا داعمين هذا الأسبوع بعد")).toBeVisible();
      await shot(page, `leaderboard-weekly-empty-${variant.name}`);
      expectClean(guard);
    });

    test("a novel's supporters: breadcrumbs, the old h1, 24 ranked rows", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, SUPPORTERS_PATH, page.getByRole("list", { name: "داعمو الرواية" }));
      await expectDocument(page, variant.theme);
      // (The <title> is checked on a build: the dev server's StrictMode keeps react-helmet-async's first title.)
      expect(await expectOneH1(page)).toBe(`لوحة الداعمين - "${NOVEL_TITLE}"`);
      const crumbs = page.getByRole("navigation", { name: "مسار التنقل" });
      expect(await hrefs(crumbs.getByRole("link"))).toEqual(["/", `/novel/${encodeURIComponent(SLUG)}`]);
      await expect(crumbs.locator('[aria-current="page"]')).toHaveText("الداعمون");
      const rows = page.getByRole("list", { name: "داعمو الرواية" }).getByRole("listitem");
      await expect(rows).toHaveCount(SUPPORTERS.length);
      await expect(rows.nth(23)).toContainText("هدية واحدة");
      // Lucide only: no Material Symbols left.
      await expect(page.locator(".material-symbols-outlined")).toHaveCount(0);
      expect(await badLinks(page)).toEqual([]);
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await shot(page, `supporters-${variant.name}`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Spot checks where the layouts change: 768 (tablet, the header search) and 1024 (the desktop header, six columns).

for (const width of [768, 1024]) {
  test.describe(`discover at ${width}`, () => {
    test.use(contextOptions({ width, height: 1024, theme: "dark" }));
    for (const [name, path, ready] of [
      ["discover", "/search", "كل الروايات"],
      ["genre", "/genre/fantasy", "فانتازيا"],
      ["leaderboard", "/leaderboard", "لوحة المتصدرين"],
      ["supporters", SUPPORTERS_PATH, `لوحة الداعمين - "${NOVEL_TITLE}"`],
    ]) {
      test(`${name} at ${width}: no horizontal scroll, one h1, clean`, async ({ page, baseURL }) => {
        const { guard } = await prepare(page, baseURL);
        await open(page, path, page.getByRole("heading", { name: ready, exact: true }));
        await expectOneH1(page);
        await expectNoHorizontalScroll(page);
        await shot(page, `${name}-${width}-dark`);
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Behaviour: filters, typing, paging, the URL.

test.describe("search behaviour", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark

  test("desktop: the field has focus; typing searches after a pause; Enter writes ?q=", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    const field = page.locator("main").getByRole("searchbox");
    await expect(field).toBeFocused();
    await page.keyboard.type("مدينة");
    await expect(page.locator("h1")).toHaveText('نتائج البحث عن: "مدينة"');
    expect(new URL(page.url()).search).toBe(""); // typing alone doesn't touch the URL, as before
    expect(state.requests.some((request) => request.startsWith("/api/search/novels?query=%D9%85%D8%AF%D9%8A%D9%86%D8%A9"))).toBe(true);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=%D9%85%D8%AF%D9%8A%D9%86%D8%A9$/);
    // Clearing the field goes back to the browse panel.
    await page.locator("main").getByRole("button", { name: "مسح البحث" }).click();
    await expect(page.locator("h1")).toHaveText("اكتشف");
    expectClean(guard);
  });

  test("filters: the sheet's draft applies on «عرض النتائج», shows as chips, and stays out of the URL", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, `/search?q=${encodeURIComponent("ا")}`, page.getByRole("tab", { name: "روايات" }));
    const button = page.getByRole("button", { name: "تصفية وترتيب" });
    await button.click();
    const sheet = page.getByRole("dialog", { name: "تصفية وترتيب" });
    await expect(sheet).toBeVisible();
    await animationsDone(sheet);
    await sheet.getByRole("radio", { name: "الأكثر شعبية" }).click();
    await sheet.getByRole("button", { name: "مكتملة فقط" }).click();
    await sheet.getByRole("button", { name: /^حتى 10/ }).click();
    await sheet.getByRole("button", { name: "فانتازيا" }).click();
    await screenshot(page, "discover-filters-sheet-1440", { fullPage: false });
    // Escape throws the draft away: nothing asked yet.
    const before = state.requests.length;
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
    expect(state.requests.length).toBe(before);

    await button.click();
    await expect(sheet.getByRole("radio", { name: "الأكثر صلة" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("radio", { name: "الأكثر شعبية" }).click();
    await sheet.getByRole("button", { name: "مكتملة فقط" }).click();
    await sheet.getByRole("button", { name: "فانتازيا" }).click();
    await sheet.getByRole("button", { name: "عرض النتائج" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "تصفية وترتيب، 3 مفعّلة" })).toBeVisible();
    await expect.poll(() => state.requests.at(-1)).toContain("genres=Fantasy&status=Completed&sortBy=MostPopular&pageNumber=1");
    const chips = page.getByRole("group", { name: "التصفية المفعّلة" });
    await expect(chips.getByRole("button")).toHaveText(["الترتيب: الأكثر شعبية", "مكتملة فقط", "فانتازيا"]);
    expect(new URL(page.url()).search).toBe(`?q=${encodeURIComponent("ا")}`);
    await screenshot(page, "discover-filters-on-1440", { fullPage: false });
    // A chip removes its filter; «إلغاء التصفية» all of them.
    await chips.getByRole("button", { name: "إزالة «فانتازيا»" }).click();
    await expect.poll(() => state.requests.at(-1)).not.toContain("genres=");
    await page.getByRole("button", { name: "إلغاء التصفية" }).first().click();
    await expect(page.getByRole("group", { name: "التصفية المفعّلة" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "تصفية وترتيب", exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "روايات" }).getByRole("listitem")).toHaveCount(20);
    expectClean(guard);
  });

  test("a long catalogue: «عرض المزيد» loads by itself as it nears, then the last page", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    const rows = page.getByRole("list", { name: "كل الروايات" }).getByRole("listitem");
    await expect(rows).toHaveCount(20);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(rows).toHaveCount(40);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(rows).toHaveCount(45);
    await expect(page.getByRole("button", { name: "عرض المزيد" })).toHaveCount(0);
    expect(state.requests.filter((request) => request.startsWith("/api/search/novels"))).toHaveLength(3);
    // The live region said what came.
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: "تم تحميل 5 نتائج" })).toHaveCount(1);
    expectClean(guard);
  });

  test("the catalogue link jumps to «كل الروايات» below the header", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    await page.getByRole("link", { name: /^كل الروايات/ }).click();
    await expect.poll(() => page.getByRole("heading", { name: "كل الروايات" }).evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeGreaterThanOrEqual(64);
    await expect.poll(() => page.getByRole("heading", { name: "كل الروايات" }).evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(200);
    expectClean(guard);
  });

  test("follow: a guest is asked to sign in first", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, `/search?q=${encodeURIComponent("ظل")}`, page.getByRole("tab", { name: "أشخاص" }));
    await page.getByRole("tab", { name: "أشخاص" }).click();
    await page.getByRole("list", { name: "أشخاص" }).getByRole("button", { name: "تابع" }).first().click();
    await expect(page.getByRole("dialog")).toContainText("لمتابعة المستخدم");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("follow: a member follows and unfollows (mocked writes); her own row says «أنت»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const member = await prepare(page, baseURL);
    await open(page, `/search?q=${encodeURIComponent("نور")}`, page.getByRole("tab", { name: "أشخاص" }));
    await page.getByRole("tab", { name: "أشخاص" }).click();
    const people = page.getByRole("list", { name: "أشخاص" }).getByRole("listitem");
    // ليلى نور is the member herself: «أنت», no button.
    await expect(people).toHaveCount(2);
    await expect(people.first()).toContainText("أنت");
    await expect(people.first().getByRole("button")).toHaveCount(0);
    await people.nth(1).getByRole("button", { name: "تابع" }).click();
    await expect(people.nth(1).getByRole("button", { name: "متابع" })).toBeVisible();
    await people.nth(1).getByRole("button", { name: "متابع" }).click();
    await expect(people.nth(1).getByRole("button", { name: "تابع" })).toBeVisible();
    expect(member.state.writes).toEqual([
      'POST /api/User/follow {"userIdToFollow":"c0ffee00-0000-4000-8000-000000000001"}',
      'DELETE /api/User/unfollow {"userToUnFollowId":"c0ffee00-0000-4000-8000-000000000001"}',
    ]);
    expectClean(member.guard);
  });

  test("a refused follow turns back and says why", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, {}, { refuseFollow: true });
    await open(page, `/search?q=${encodeURIComponent("نور")}`, page.getByRole("tab", { name: "أشخاص" }));
    await page.getByRole("tab", { name: "أشخاص" }).click();
    const row = page.getByRole("list", { name: "أشخاص" }).getByRole("listitem").nth(1);
    await row.getByRole("button", { name: "تابع" }).click();
    await expect(page.locator("[data-sonner-toast]")).toContainText("لا يمكنك متابعة هذا المستخدم.");
    await expect(row.getByRole("button", { name: "تابع" })).toBeVisible();
    // The refused request is logged by the browser (400): nothing else may reach the console.
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/400/.test(line)));
    expectClean(guard);
  });
});

test.describe("genre behaviour", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark

  test("a sort or status starts again from page 1; a page link keeps them; the URL drops what isn't the view", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/genre/fantasy?page=1&sorting=popular&utm_source=x", page.locator("main ul li a").first());
    await expect(page).toHaveURL(/\/genre\/fantasy$/);
    await page.getByRole("navigation", { name: "التنقل بين الصفحات" }).getByRole("link", { name: "التالي" }).click();
    await expect(page).toHaveURL(/\/genre\/fantasy\?page=2$/);
    // (Not the last request: the shelves under the grid and the sentence under the intro ask for their own lists.)
    await expect.poll(() => state.requests).toContain("/api/genre/fantasy/novels?PageNumber=2&PageSize=20&Sorting=popular");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("radio", { name: "رائج" }).click();
    await expect(page).toHaveURL(/\/genre\/fantasy\?sorting=trending$/);
    await page.getByRole("radio", { name: "مستمرة" }).click();
    await expect(page).toHaveURL(/\/genre\/fantasy\?sorting=trending&completed=false$/);
    await expect.poll(() => state.requests).toContain("/api/genre/fantasy/novels?PageNumber=1&PageSize=20&Sorting=trending&IsCompleted=false");
    const pager = page.getByRole("navigation", { name: "التنقل بين الصفحات" });
    await expect(pager.getByRole("link", { name: "الصفحة 2", exact: true })).toHaveAttribute("href", "/genre/fantasy?sorting=trending&completed=false&page=2");
    // The completed novels of the genre fit on one page: no page links.
    await page.getByRole("radio", { name: "مكتملة" }).click();
    await expect(page).toHaveURL(/\/genre\/fantasy\?sorting=trending&completed=true$/);
    await expect(page.getByText("15 رواية")).toBeVisible();
    await expect(page.locator('main ul[aria-label="روايات فانتازيا"] > li')).toHaveCount(15);
    await expect(pager).toHaveCount(0);
    // Back to «الكل»: completed leaves the URL.
    await page.getByRole("radio", { name: "الكل" }).click();
    await expect(page).toHaveURL(/\/genre\/fantasy\?sorting=trending$/);
    expectClean(guard);
  });

  test("by keyboard: the sorts are one tab stop; the left arrow chooses the next sort (RTL)", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/genre/fantasy", page.locator("main ul li a").first());
    const sorts = page.getByRole("radiogroup", { name: "الترتيب" });
    await sorts.getByRole("radio", { name: "الأكثر شعبية" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(sorts.getByRole("radio", { name: "الأعلى تقييمًا" })).toBeFocused();
    await expect(page).toHaveURL(/\?sorting=rating$/);
    await expect(sorts.getByRole("radio", { name: "الأعلى تقييمًا" })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("End");
    await expect(sorts.getByRole("radio", { name: "الأفضل" })).toBeFocused();
    await expect(page).toHaveURL(/\?sorting=top_rated$/);
    await expect(sorts.getByRole("radio", { name: "الأفضل" })).toHaveAttribute("aria-checked", "true");
    // Tab leaves the group for the statuses (one stop each group).
    await page.keyboard.press("Tab");
    expect((await focused(page)).name).toBe("الكل");
    await screenshot(page, "genre-keyboard-1440", { fullPage: false });
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Empty, failed and missing.

test.describe("empty and failed states", () => {
  test.use(contextOptions(VARIANTS[0])); // 390 dark

  test("no novel or person matches: calm empty states, never an error", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, `/search?q=${encodeURIComponent("لا شيء هنا")}`, page.getByText("لا توجد روايات مطابقة"));
    await expect(page.getByText("قد تفيد كلمات أخرى أو اسم أقصر.")).toBeVisible();
    await screenshot(page, "discover-empty-390");
    await page.getByRole("tab", { name: "أشخاص" }).click();
    await expect(page.getByText("لا يوجد أحد بهذا الاسم")).toBeVisible();
    await screenshot(page, "discover-people-empty-390");
    expectClean(guard);
  });

  test("the search fails: an error with a retry (never «no results»), and a second page's failure in place", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, {}, { fail: new Set(["searchNovels"]) });
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    const catalogue = page.getByRole("region", { name: "كل الروايات" });
    await expect(catalogue.getByRole("alert")).toContainText("تعذّر التحميل", { timeout: 15000 });
    await expect(catalogue.getByText("لا روايات بهذه التصفية")).toHaveCount(0);
    await revealDeferred(page);
    await screenshot(page, "discover-catalogue-failed-390");
    state.fail.clear();
    state.failNext.add("searchNovels");
    await catalogue.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(catalogue.getByRole("listitem")).toHaveCount(20);
    await catalogue.getByRole("button", { name: "عرض المزيد" }).click();
    await expect(catalogue.getByRole("alert")).toContainText("تعذّر التحميل", { timeout: 15000 });
    await expect(catalogue.getByRole("listitem")).toHaveCount(20);
    state.failNext.clear();
    await catalogue.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(catalogue.getByRole("listitem")).toHaveCount(40);
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503/.test(line)));
    expectClean(guard);
  });

  test("a shelf fails on its own; the rest of discover loads", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL, {}, { fail: new Set(["Trending"]) });
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    await expect(page.getByRole("region", { name: "الأكثر رواجًا" }).getByRole("alert")).toContainText("تعذّر التحميل", { timeout: 15000 });
    await expect(page.getByRole("region", { name: "وصل حديثًا" }).getByRole("link").first()).toBeVisible();
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503/.test(line)));
    expectClean(guard);
  });

  test("genre: an empty genre, a failed list with a retry, and an unknown genre", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/genre/comedy", page.getByText("لا توجد روايات هنا بعد"));
    expect(await expectOneH1(page)).toBe("كوميديا");
    await expect(page.getByRole("navigation", { name: "التنقل بين الصفحات" })).toHaveCount(0);
    await screenshot(page, "genre-empty-390");

    state.fail.add("genreNovels");
    await open(page, "/genre/fantasy", page.getByRole("alert"));
    await expect(page.getByRole("alert")).toContainText("تعذّر التحميل");
    await screenshot(page, "genre-failed-390");
    state.fail.clear();
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(page.locator('main ul[aria-label="روايات فانتازيا"] > li')).toHaveCount(20);

    // The shelves under the grid failing: they leave the page as it is (no error, no gap); the grid and its page links
    // stay. Then the sentence's list failing too (the default view's): the sentence goes, nothing else.
    state.fail.add("genreNewest");
    state.fail.add("genreComplete");
    await open(page, "/genre/fantasy", page.locator('main ul[aria-label="روايات فانتازيا"] > li').first());
    await expect(page.getByRole("region", { name: "أحدث روايات فانتازيا" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "روايات فانتازيا مكتملة على سرد" })).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("أكثر روايات فانتازيا قراءة على سرد")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "التنقل بين الصفحات" })).toBeVisible();
    await screenshot(page, "genre-shelves-failed-390");
    state.fail.clear();
    // An empty genre: no sentence (no novel), no shelves.
    await open(page, "/genre/comedy", page.getByText("لا توجد روايات هنا بعد"));
    await expect(page.getByText("قراءة على سرد")).toHaveCount(0);
    await expect(page.getByRole("region", { name: /أحدث روايات|مكتملة على سرد/ })).toHaveCount(0);

    await open(page, "/genre/no-such-genre", page.getByRole("heading", { name: "النوع غير موجود" }));
    expect(await expectOneH1(page)).toBe("النوع غير موجود");
    await expect(page.getByRole("link", { name: "العودة إلى الاستكشاف" })).toHaveAttribute("href", "/search");
    await screenshot(page, "genre-not-found-390");
    // horror: a genre the API answers 404 for.
    await open(page, "/genre/horror", page.getByRole("heading", { name: "النوع غير موجود" }));
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503|404/.test(line)));
    expectClean(guard);
  });

  test("leaderboard and supporters fail with a retry; a novel with no supporters; an unknown novel", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, {}, { fail: new Set(["leaderboardAllTime", "supporters"]) });
    await open(page, "/leaderboard", page.getByRole("alert"));
    await expect(page.getByRole("alert")).toContainText("تعذّر التحميل");
    await screenshot(page, "leaderboard-failed-390");
    await open(page, SUPPORTERS_PATH, page.getByRole("alert"));
    await screenshot(page, "supporters-failed-390");
    state.fail.clear();
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(page.getByRole("list", { name: "داعمو الرواية" }).getByRole("listitem")).toHaveCount(SUPPORTERS.length);

    state.supporters = [];
    await open(page, SUPPORTERS_PATH, page.getByText("لا داعمين لهذه الرواية بعد"));
    await expect(page.getByRole("link", { name: "العودة إلى الرواية" })).toHaveAttribute("href", `/novel/${encodeURIComponent(SLUG)}`);
    await screenshot(page, "supporters-empty-390");

    await open(page, "/novel/00000-no-such-novel/supporters", page.getByRole("heading", { name: "الرواية غير موجودة" }));
    expect(await expectOneH1(page)).toBe("الرواية غير موجودة");
    await screenshot(page, "supporters-not-found-390");
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/503|404/.test(line)));
    expectClean(guard);
  });

  test("a member sees her own row marked on the leaderboard", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/leaderboard", page.getByRole("list", { name: "المتصدرون: كل الأوقات" }));
    const mine = page.getByRole("listitem").filter({ hasText: "أنت" });
    await expect(mine).toHaveCount(1);
    await expect(mine.getByRole("link")).toHaveAttribute("href", `/profile/${LEADERS[0].userName}`);
    expect(LEADERS[0].userId).toBe(MY_ID);
    await screenshot(page, "leaderboard-member-390", { fullPage: false });
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard and C11 reduced motion.

test.describe("keyboard and reduced motion", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark

  test("the period by arrows; the result tabs by arrows and Enter", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/leaderboard", page.getByRole("list", { name: "المتصدرون: كل الأوقات" }));
    await page.getByRole("radio", { name: "كل الأوقات" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("radio", { name: "هذا الأسبوع" })).toBeFocused();
    await expect(page.getByRole("radio", { name: "هذا الأسبوع" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("لا داعمين هذا الأسبوع بعد")).toBeVisible();

    await open(page, `/search?q=${encodeURIComponent("ظل")}`, page.getByRole("tab", { name: "روايات" }));
    await page.getByRole("tab", { name: "روايات" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "أشخاص" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "أشخاص" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("list", { name: "أشخاص" })).toBeVisible();
    expectClean(guard);
  });

  test("the filter sheet keeps focus inside and gives it back", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/search", page.getByRole("heading", { name: "كل الروايات" }));
    const button = page.getByRole("button", { name: "تصفية وترتيب" });
    await button.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "تصفية وترتيب" });
    await expect(sheet).toBeVisible();
    for (let index = 0; index < 30; index += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page)).inDialog, "focus stays in the sheet").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    expectClean(guard);
  });

  test("reduced motion: page links jump to the top, nothing animates", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL, { reducedMotion: "reduce" });
    await open(page, "/genre/fantasy", page.locator("main ul li a").first());
    const next = page.getByRole("navigation", { name: "التنقل بين الصفحات" }).getByRole("link", { name: "التالي" });
    await next.scrollIntoViewIfNeeded();
    // Every scroll position on the way up: a jump has none between the start and the top.
    const start = await page.evaluate(() => {
      window.__scrolls = [];
      addEventListener("scroll", () => window.__scrolls.push(window.scrollY));
      return window.scrollY;
    });
    expect(start).toBeGreaterThan(500);
    await next.click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    const between = await page.evaluate((from) => window.__scrolls.filter((y) => y > 0 && y < from - 1), start);
    expect(between, "no smooth scroll on the way up").toEqual([]);
    await page.waitForLoadState("networkidle");
    const longest = await page.evaluate(() =>
      Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
    );
    expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    expectClean(guard);
  });
});
