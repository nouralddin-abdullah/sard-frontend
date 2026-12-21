import { expect, test } from "@playwright/test";
import { API, DISCOVER_NOVELS, discoverApi, discoverState, searchItem } from "./fixtures/discover.js";
import { NOVEL as PAGE_NOVEL, novelApi, novelPath, novelState } from "./fixtures/novel-page.js";
import { NOVEL, NOVEL_CHAPTER, readerApi, readerPath, readerState } from "./fixtures/reader.js";
import { VARIANTS, contextOptions, expectClean, expectNoHorizontalScroll, expectOneH1, preparePage, revealDeferred, screenshot, settle } from "./harness.js";

// Novel names are shown exactly as their writers typed them (docs/seo/indexing-decisions.md, «Names are shown as typed»):
// status notes, emoji, dots, brackets, repeated spaces and any length. Here at 390px with names like production's and
// worse, in the places that lay names out: the genre page (its sentence, grid and shelves), the novel page (h1, trail,
// share text, shelves) and the reader's «روايات مشابهة». Each name is whole in the document, and nothing overflows (a
// tile shows two lines of it). The same names on the crawler's pages: cloudflare-worker/tests/names-as-typed.mjs.

const LONG = "حكاية طويلة جداً عن مدينة بعيدة وأناس كثيرين لا يعرفون بعضهم أبداً ولا يعرفهم أحد ( جاري تعديل السرد ) ...";
const NAMES = [
  "خطوة 💫",
  LONG,
  "ملحمة سفينة الفكر وحرية فلسطين 🇵🇸",
  "رواية( سراع على  المبادئ )",
  "Ship of Thought Pirate ☠️",
  "شيخ في محراب قلبي ( مكتملة )",
  "المنزل الغريب ...",
  '<قلب> & "نار" &amp; <3',
];
const named = DISCOVER_NOVELS.map((novel, index) => ({ ...novel, title: NAMES[index % NAMES.length], chapterCount: 5, isDraft: false }));
const titleOf = new Map(named.map((novel) => [`/novel/${encodeURIComponent(novel.slug)}`, novel.title]));
const paged = (items) => ({ items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });
const json = (route, body) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

/** The lists of novels, answered with the names above (register last, so it is asked first). */
const namedLists = (page) =>
  page.route(`${API}/**`, (route) => {
    const url = new URL(route.request().url());
    const size = Number(url.searchParams.get("PageSize") || url.searchParams.get("pageSize")) || 20;
    if (/^\/api\/genre\/[^/]+\/novels$/.test(url.pathname)) {
      const complete = url.searchParams.get("IsCompleted") === "true";
      return json(route, paged((complete ? named.slice(20) : named).slice(0, size).map((novel) => (complete ? { ...novel, status: "Completed" } : novel))));
    }
    if (url.pathname === "/api/search/novels") return json(route, paged([...named].reverse().slice(0, size).map(searchItem)));
    if (/\/recommendations$/.test(url.pathname)) return json(route, named.slice(10, 20));
    if (/^\/api\/myworks\/user\//.test(url.pathname)) return json(route, paged(named.slice(0, 6)));
    return route.fallback();
  });

/** Every link to a novel of the lists inside `scope`: its text starts with the name as typed, its cover names it too. */
const expectNames = async (scope, atLeast) => {
  const links = await scope.locator('a[href^="/novel/"]').evaluateAll((all) =>
    all.map((a) => ({ href: a.getAttribute("href"), text: a.textContent, alt: a.querySelector("img")?.getAttribute("alt") }))
  );
  const listed = links.filter(({ href }) => titleOf.has(href));
  expect(listed.length).toBeGreaterThanOrEqual(atLeast);
  for (const { href, text, alt } of listed) {
    const title = titleOf.get(href);
    expect(text).toContain(title);
    if (alt) expect(alt).toBe(title.startsWith("رواية") ? `غلاف ${title}` : `غلاف رواية ${title}`);
  }
  return new Set(listed.map(({ href }) => titleOf.get(href)));
};

/** Tiles and names wider than their place on the shelf or in the grid (clipped or running over the next one). */
const overflowing = (scope) =>
  scope.locator("li").evaluateAll((items) =>
    items.filter((li) => [...li.querySelectorAll("a, span")].some((el) => el.getBoundingClientRect().width > li.getBoundingClientRect().width + 0.5 || el.scrollWidth > li.clientWidth + 1))
      .map((li) => li.textContent)
  );

for (const variant of VARIANTS.slice(0, 2)) {
  test.describe(`names as typed at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("the genre page: the sentence, the grid and both shelves", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await discoverApi(page, discoverState());
      await namedLists(page);
      await page.goto("/genre/fantasy");
      const main = page.locator("main");
      await expect(page.getByRole("region", { name: "روايات فانتازيا مكتملة على سرد" })).toBeVisible();
      await expect(page.getByRole("region", { name: "أحدث روايات فانتازيا" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(main).toContainText(`«${NAMES[0]}» و«${LONG}» و«${NAMES[2]}».`);
      expect([...(await expectNames(main, 34))].sort()).toEqual([...NAMES].sort());
      expect(await overflowing(main)).toEqual([]);
      await expectNoHorizontalScroll(page);
      await revealDeferred(page);
      await settle(page);
      await screenshot(page, `names-genre-top-${variant.name}`, { fullPage: false });
      for (const [name, title] of [["newest", "أحدث روايات فانتازيا"], ["complete", "روايات فانتازيا مكتملة على سرد"]]) {
        await screenshot(page, `names-genre-${name}-${variant.name}`, { locator: page.getByRole("region", { name: title }), margin: 8 });
      }
      expectClean(guard);
    });

    test("the novel page: the h1, the trail, what is shared, and its shelves", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      // The phone's own share sheet, recorded instead of opened.
      await page.addInitScript(() => {
        window.__shared = [];
        navigator.share = async (data) => void window.__shared.push(data);
      });
      for (const [i, title] of NAMES.entries()) {
        const novel = { ...PAGE_NOVEL, title };
        await novelApi(page, novelState({ novels: [novel] }));
        await namedLists(page);
        await page.goto(novelPath(novel));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
        expect(await expectOneH1(page)).toBe(title);
        await expect(page.getByRole("navigation", { name: "مسار التنقل" })).toContainText(title);
        expect(await page.locator("main img").first().getAttribute("alt")).toBe(title.startsWith("رواية") ? `غلاف ${title}` : `غلاف رواية ${title}`);
        await page.getByRole("button", { name: "مشاركة" }).click();
        await expect.poll(() => page.evaluate(() => window.__shared)).toEqual([
          { title, text: `اقرأ «${title}» على سرد`, url: `https://www.sardnovels.com/novel/${novel.slug}` },
        ]);
        await expectNoHorizontalScroll(page);
        if (i > 1) continue; // the emoji name and the long one: the shelves and the screenshots
        await page.waitForLoadState("networkidle");
        for (const heading of ["روايات أخرى نشرها ليلى نور", "روايات مشابهة"]) {
          const shelf = page.getByRole("region", { name: heading });
          await expect(shelf).toBeVisible();
          await expectNames(shelf, 5);
          expect(await overflowing(shelf)).toEqual([]);
        }
        await revealDeferred(page);
        await settle(page);
        await screenshot(page, `names-novel-${i ? "long" : "emoji"}-top-${variant.name}`, { fullPage: false });
        await screenshot(page, `names-novel-author-shelf-${variant.name}`, { locator: page.getByRole("region", { name: "روايات أخرى نشرها ليلى نور" }), margin: 8 });
        await screenshot(page, `names-novel-similar-shelf-${variant.name}`, { locator: page.getByRole("region", { name: "روايات مشابهة" }), margin: 8 });
      }
      expectClean(guard);
    });

    test("the reader's similar novels", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await readerApi(page, readerState());
      await namedLists(page);
      await page.goto(readerPath(NOVEL, NOVEL_CHAPTER));
      const similar = page.getByRole("region", { name: "روايات مشابهة" });
      await similar.scrollIntoViewIfNeeded();
      await expect(similar.getByRole("link")).toHaveCount(3);
      await expectNames(similar, 3);
      expect(await overflowing(similar)).toEqual([]);
      await expectNoHorizontalScroll(page);
      await settle(page);
      await screenshot(page, `names-reader-similar-${variant.name}`, { locator: similar, margin: 8 });
      expectClean(guard);
    });
  });
}
