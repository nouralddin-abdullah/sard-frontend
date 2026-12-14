import { expect, test } from "@playwright/test";
import { BOOK, LONG, NOVEL, NOVEL_CHAPTER, readerApi, readerPath, readerState } from "./fixtures/reader.js";
import { contextOptions, expectClean, preparePage } from "./harness.js";
import { chapterPageTitle } from "../../src/utils/seo.js";

// Phase 1C, the chapter reader on a production build (the dev server drops Helmet's tags and has no early script):
// index.html's early script asks for the novel, the chapter and the list once and the reader takes those answers (no
// second request), preloads the reader's code, its style sheet and the Naskh face, and the site shell is never
// downloaded; the head's canonical is the encoded API slug with the lower-case id whatever the address's case; the
// not-found view, an id that can't be a chapter's and a chapter with almost no text are noindex; the LCP is the text.

test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

/** Every script and style file the page loads. */
const assetsOf = (page) => {
  const files = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/assets/")) files.push(url.pathname);
  });
  return files;
};

test("one request each for the novel, the chapter and the list, started from the HTML; the reader's code and face preloaded; no shell", async ({ page, baseURL }) => {
  const guard = await preparePage(page, baseURL);
  const state = readerState();
  await readerApi(page, state);
  const files = assetsOf(page);
  await page.addInitScript(() => {
    window.__lcp = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__lcp.push(entry.element ? entry.element.closest("article, header, nav, div")?.tagName ?? entry.element.tagName : null);
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(readerPath(BOOK, LONG));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LONG.title);
  await page.waitForLoadState("networkidle");

  const count = (path) => state.reads.filter((read) => read.split("?")[0] === path).length;
  expect(count(`/api/novel/${BOOK.slug}`)).toBe(1);
  expect(count(`/api/novel/${BOOK.id}/chapter/${LONG.id}`)).toBe(1);
  expect(count(`/api/novel/${BOOK.id}/chapter`)).toBe(1);

  const head = await page.evaluate(() => ({
    modules: [...document.querySelectorAll('link[rel="modulepreload"]')].map((link) => link.getAttribute("href")),
    fonts: [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((link) => link.getAttribute("href")),
  }));
  expect(head.modules.some((href) => /\/ReaderPage-[\w-]+\.js$/.test(href))).toBe(true);
  expect(head.fonts.some((href) => /noto-naskh-arabic-arabic-400-normal-[\w-]+\.woff2$/.test(href))).toBe(true);
  expect(head.fonts.some((href) => /noto-naskh-arabic-latin-400-normal-[\w-]+\.woff2$/.test(href))).toBe(true);
  // The shell's own chunks (its header, footer, bottom nav) are never fetched by the reader; nor are Cairo or
  // Scheherazade, or Amiri unless she reads in it.
  expect(files.filter((file) => /\/shell-/.test(file) && !/\/shell-common-/.test(file))).toEqual([]);
  expect(files.filter((file) => /cairo|scheherazade|amiri/i.test(file))).toEqual([]);
  // The LCP is the text (no cover or avatar on the reader's first screen).
  const lcp = await page.evaluate(() => window.__lcp);
  expect(lcp.length).toBeGreaterThan(0);
  expect(lcp.every((tag) => tag !== "IMG")).toBe(true);
  expectClean(guard);
});

test("the head: the worker's title, the canonical with the encoded slug and the lower-case id, whatever the address's case", async ({ page, baseURL }) => {
  await preparePage(page, baseURL);
  await readerApi(page, readerState());
  await page.goto(`/novel/${encodeURIComponent(NOVEL.slug)}/chapter/${NOVEL_CHAPTER.id.toUpperCase()}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NOVEL_CHAPTER.title);
  await expect(page).toHaveTitle(chapterPageTitle({ chapter: NOVEL_CHAPTER, novel: NOVEL }));
  const canonical = `https://www.sardnovels.com/novel/${encodeURIComponent(NOVEL.slug)}/chapter/${NOVEL_CHAPTER.id}`;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
  // Indexable: the worker's own robots value, word for word (seo-worker.js html()).
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow, max-image-preview:large");
  await expect(page.locator("main h1")).toHaveCount(1);
});

test("noindex: a chapter that doesn't exist, an id that can't be one, a chapter with almost no text", async ({ page, baseURL }) => {
  await preparePage(page, baseURL);
  const state = readerState();
  await readerApi(page, state);
  await page.goto(`/novel/${encodeURIComponent(BOOK.slug)}/chapter/ffffffff-0000-4000-8000-000000000000`);
  await expect(page.getByRole("heading", { level: 1, name: "الفصل غير موجود" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

  await page.goto(`/novel/${encodeURIComponent(BOOK.slug)}/chapter/not-a-chapter`);
  await expect(page.getByRole("heading", { level: 1, name: "الفصل غير موجود" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  // An id that can't be a chapter's is never asked for (not even by the early script).
  expect(state.reads.filter((read) => read.includes("not-a-chapter"))).toEqual([]);

  // A placeholder chapter («.» and «..»): the page stays for readers, out of search (the worker's rule).
  const thin = { ...LONG, paragraphs: [{ id: "f0000000-0000-4000-8000-000000000001", content: ".", orderIndex: 0, contentType: "text", commentsCount: 0 }] };
  await page.route(new RegExp(`/api/novel/${BOOK.id}/chapter/${LONG.id}$`), (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(thin) })
  );
  await page.goto(readerPath(BOOK, LONG));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LONG.title);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
});
