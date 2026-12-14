import { test, expect } from "@playwright/test";

// The chapter reader scrolls the page itself (no nested scroll box), its reading progress follows the window's scroll,
// and its page grows with the chapter (a minimum height, never a fixed one). The API is mocked: a long chapter of a
// fixture novel (before Phase 1C this spec opened a chapter that doesn't exist on the production API, and checked a
// style attribute React never writes, so it could not pass).

const API = "https://api-sareed.runasp.net";
const AUTHOR = { id: "6f1c2a4e-0000-4000-8000-000000000002", userName: "author1", displayName: "كاتبة الرواية", profilePhoto: null };
const NOVEL = {
  id: "7a1c0e2b-1111-4111-8111-000000000001",
  slug: "7a1c0-ظل-الأمير",
  title: "ظل الأمير",
  genresList: [{ id: 1, name: "Fantasy", slug: "fantasy" }],
  coverImageUrl: null,
  summary: "رواية تجريبية عن أمير يعيش في الظل.",
  status: "Ongoing",
  chapterCount: 1,
  isDraft: false,
  author: AUTHOR,
};
const CHAPTER = {
  id: "c0000000-0000-4000-8000-000000000001",
  novelId: NOVEL.id,
  title: "الفصل الأول: البداية",
  author: AUTHOR,
  commentsCount: 0,
  totalCommentsCount: 0,
  publishedAt: "2026-09-01T08:00:00Z",
  isLocked: false,
  lockMessage: null,
  paragraphs: Array.from({ length: 40 }, (_, i) => ({
    id: `p${i}`,
    orderIndex: i,
    contentType: "text",
    content: `فقرة ${i + 1}: كان الليل طويلاً، والمطر يطرق النوافذ بإصرار، والريح تحمل أصواتًا بعيدة من البحر.`,
    commentsCount: 0,
  })),
};

test.describe("Chapter Reader Scrolling", () => {
  test.beforeEach(async ({ page }) => {
    const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    await page.route(`${API}/**`, (route) => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname);
      if (path === `/api/novel/${NOVEL.slug}`) return json(route, NOVEL);
      if (path === `/api/novel/${NOVEL.id}/chapter`) return json(route, [{ ...CHAPTER, paragraphs: undefined }]);
      if (path === `/api/novel/${NOVEL.id}/chapter/${CHAPTER.id}`) return json(route, CHAPTER);
      return json(route, {}, 404);
    });
    await page.goto(`/novel/${NOVEL.slug}/chapter/${CHAPTER.id}`);
    await expect(page.getByRole("heading", { level: 1, name: CHAPTER.title })).toBeVisible();
  });

  test("should allow natural body scrolling instead of nested scroll", async ({ page }) => {
    // No box between the text and the window scrolls on its own.
    const nested = await page.locator("article").evaluate((article) => {
      for (let el = article; el && el !== document.body; el = el.parentElement) {
        const { overflowY } = getComputedStyle(el);
        if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) return el.tagName;
      }
      return null;
    });
    expect(nested).toBeNull();

    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.scrollBy(0, 500));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollBefore);
  });

  test("should update progress bar on window scroll", async ({ page }) => {
    const progress = page.getByRole("progressbar", { name: "تقدّم القراءة" });
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(async () => Number(await progress.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(99);
  });

  test("main content should use min-height not fixed height", async ({ page }) => {
    const sizes = await page.locator("[data-reader-theme]").evaluate((root) => {
      const style = getComputedStyle(root);
      return {
        minHeight: parseFloat(style.minHeight),
        inlineHeight: root.style.height,
        height: root.getBoundingClientRect().height,
        viewport: window.innerHeight,
      };
    });
    expect(sizes.minHeight).toBeGreaterThanOrEqual(sizes.viewport);
    expect(sizes.inlineHeight).toBe("");
    // A long chapter makes the page taller than the screen.
    expect(sizes.height).toBeGreaterThan(sizes.viewport);
  });
});
