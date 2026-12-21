import { expect, test } from "@playwright/test";
import { authorWorksPath, chapterSimilarShelf, recommendationsPath, RECOMMENDATIONS } from "../../src/utils/seo.js";
import { API_HOST, ME, apiAnswer, setSession } from "./fixtures/api.js";
import { BLOCKS, BOOK, BOOK_CHAPTERS, LOCKED, LONG, NOVEL, NOVEL_CHAPTER, NOVEL_CHAPTERS, readerApi, readerPath, readerState } from "./fixtures/reader.js";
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
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phase 1C, the chapter reader (docs/design/page-inventory.md §5.0 and "Phase 1C"; design system §6 and §12). C4
// screenshots at 390, 412 and 1440 in the site's dark and light themes for a short chapter, a long one, one with every
// block kind and a locked one, guest and member; C5 a clean console; C7 one h1 (the chapter title); C8 real links;
// C10 keyboard (the arrows, Escape, the sheets' focus); C11 reduced motion; C12 touch targets; and the phase's checks:
// the four page themes on both site themes with the text's contrast, the old settings migrated, the reading font,
// the bars (hide while reading, tap, focus mode, the text never moves), auto-next (off by default; a visible countdown
// and a cancel when on), the chapter list, the settings, paragraph comments and replies (post, like, delete, report),
// early access (sign in first, then subscribe), reading progress sent (mocked), links that open a paragraph's
// comments, and the not-found view. Every write is answered by fixtures/reader.js and recorded; nothing reaches the
// real API (the chapter GET counts a read: it is answered here too).

const TOKEN = "sard-auth-token";
const WIDTHS = [...VARIANTS.slice(0, 2), { name: "412-dark", width: 412, height: 915, theme: "dark" }, { name: "412-light", width: 412, height: 915, theme: "light" }, ...VARIANTS.slice(2)];

const signIn = async (context, baseURL) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Opens a chapter (with `storage` entries set first) and waits for its title. Returns { guard, state }. */
const openReader = async (page, baseURL, novel, chapter, { search = "", storage, state = readerState(), reducedMotion } = {}) => {
  const guard = await preparePage(page, baseURL, { reducedMotion });
  if (storage) {
    await page.addInitScript((entries) => {
      try {
        for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
      } catch {
        // Storage blocked: the test says so.
      }
    }, storage);
  }
  await readerApi(page, state);
  await page.goto(`${readerPath(novel, chapter)}${search}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(chapter.title.trim());
  return { guard, state };
};

/** Scrolls the page by `dy` in a few steps, as a finger or a wheel does (each step a scroll event and a frame). */
const scrollBy = async (page, dy) => {
  for (let i = 0; i < 4; i += 1) {
    await page.evaluate((step) => window.scrollBy(0, step), dy / 4);
    await page.waitForTimeout(50);
  }
};

/** A point on the text of a paragraph without comments near the middle of the screen, and that paragraph's id. */
const tapPoint = (page) =>
  page.evaluate(() => {
    const blocks = [...document.querySelectorAll(".sard-block[data-paragraph-id]")].filter((block) => !block.querySelector('button[aria-label$="على الفقرة"]:not([aria-label="تعليق على الفقرة"])'));
    const middle = window.innerHeight / 2;
    const block = blocks.find((b) => b.getBoundingClientRect().bottom > middle) ?? blocks[0];
    const box = block.querySelector("p").getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + Math.min(20, box.height / 2), id: block.getAttribute("data-paragraph-id") };
  });

const topBar = (page) => page.locator("div.sticky.top-0 > div").first();
const bottomBar = (page) => page.getByRole("navigation", { name: "التنقل بين الفصول" });
const readerRoot = (page) => page.locator("[data-reader-theme]").first();

/** The WCAG contrast of the first paragraph's text on the page. */
const textContrast = (page) =>
  page.locator(".sard-block p").first().evaluate((p) => {
    const parse = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const root = p.closest("[data-reader-theme]");
    const [a, b] = [lum(parse(getComputedStyle(p).color)), lum(parse(getComputedStyle(root).backgroundColor))].sort((x, y) => y - x);
    return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
  });

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 at every width, in both site themes.

for (const variant of WIDTHS) {
  const phone = variant.width < 600;
  test.describe(`reader at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("guest: a short and a long chapter, one h1, real links, clean, the page follows the site", async ({ page, baseURL }) => {
      const { guard } = await openReader(page, baseURL, NOVEL, NOVEL_CHAPTER);
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe(NOVEL_CHAPTER.title);
      // Until she picks a page theme the page follows the site.
      await expect(readerRoot(page)).toHaveAttribute("data-reader-theme", variant.theme);

      // Previous and next are real links (rel prev/next); the back link, the novel and the author too.
      await expect(bottomBar(page).locator('a[rel="prev"]')).toHaveAttribute("href", readerPath(NOVEL, NOVEL_CHAPTERS[0]));
      await expect(bottomBar(page).locator('a[rel="next"]')).toHaveAttribute("href", readerPath(NOVEL, NOVEL_CHAPTERS[2]));
      await expect(page.getByRole("link", { name: "العودة إلى الرواية" })).toHaveAttribute("href", `/novel/${encodeURIComponent(NOVEL.slug)}`);
      await expect(page.locator('article a[rel="author"]')).toHaveAttribute("href", "/profile/layla-noor");
      await expect(page.locator('section a[rel="next"]')).toHaveAttribute("href", readerPath(NOVEL, NOVEL_CHAPTERS[2]));
      expect(await badLinks(page), "links without a real href").toEqual([]);
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `reader-chapter-${variant.name}`, { fullPage: false });

      // «روايات مشابهة» after the end card: three of the novel page's similar novels, real links (SEO S6). The worker's
      // chapter page links the same three in the same order from the same answers (the guard in
      // cloudflare-worker/tests/genre-chapter-and-novel-links.mjs): the recommendations less the account's own novels.
      const similar = page.getByRole("region", { name: "روايات مشابهة" });
      await similar.scrollIntoViewIfNeeded();
      await expect(similar.getByRole("link")).toHaveCount(3);
      const answer = (path) => apiAnswer("GET", new URL(`https://${API_HOST}${path}`)).body;
      const picks = chapterSimilarShelf({
        recommendations: answer(recommendationsPath(NOVEL.id, RECOMMENDATIONS)),
        works: answer(authorWorksPath(NOVEL.author.id)).items,
        novel: NOVEL,
        chapterId: NOVEL_CHAPTER.id,
      });
      expect(picks.map((novel) => novel.title)).toEqual(["مدينة بلا ساعات", "بيت الأشباح في حارة الياسمين", "خيوط العنكبوت"]);
      expect(await similar.getByRole("link").evaluateAll((links) => links.map((a) => decodeURIComponent(a.getAttribute("href"))))).toEqual(
        picks.map((novel) => `/novel/${novel.slug}`)
      );

      // A long chapter asks for them only near its end, so they never compete with the text.
      const asked = [];
      page.on("request", (request) => {
        if (/\/recommendations\?/.test(request.url())) asked.push(request.url());
      });
      await openReader(page, baseURL, BOOK, LONG);
      await settle(page);
      expect(asked, "similar novels asked for at the top of a long chapter").toEqual([]);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `reader-long-${variant.name}`, { fullPage: false });
      if (phone) {
        const small = await smallTargets(page, { root: "main" });
        expect(small, "touch targets under 44px").toEqual([]);
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(400);
      await expect(topBar(page)).toHaveAttribute("data-visible", "");
      await screenshot(page, `reader-long-end-${variant.name}`, { fullPage: false });
      await expect(similar.getByRole("link")).toHaveCount(3);
      expect(asked).toHaveLength(1);
      await similar.scrollIntoViewIfNeeded();
      await settle(page);
      await screenshot(page, `reader-similar-${variant.name}`, { fullPage: false });
      expectClean(guard);
    });

    test("every block kind, a locked chapter, and a member's view", async ({ page, context, baseURL }) => {
      const { guard } = await openReader(page, baseURL, BOOK, BLOCKS);
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `reader-blocks-${variant.name}`);

      await openReader(page, baseURL, BOOK, LOCKED);
      await expect(page.getByRole("heading", { level: 2, name: "هذا الفصل مقفل" })).toBeVisible();
      await expect(page.getByText("يُتاح للجميع")).toBeVisible();
      await expect(page.getByRole("button", { name: "سجّل الدخول للاشتراك" })).toBeVisible();
      await settle(page);
      await screenshot(page, `reader-locked-guest-${variant.name}`, { fullPage: false });
      expect(await expectOneH1(page)).toBe(LOCKED.title);

      await signIn(context, baseURL);
      await openReader(page, baseURL, BOOK, LOCKED);
      await expect(page.getByRole("button", { name: "اشترك الآن" })).toBeVisible();
      await settle(page);
      await screenshot(page, `reader-locked-member-${variant.name}`, { fullPage: false });

      await openReader(page, baseURL, BOOK, LONG);
      await settle(page);
      await screenshot(page, `reader-long-member-${variant.name}`, { fullPage: false });
      if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44px").toEqual([]);
      expectClean(guard);
    });

    test("the settings, the chapter list and the comments, open", async ({ page, baseURL }) => {
      const { guard } = await openReader(page, baseURL, BOOK, LONG);
      await page.getByRole("button", { name: "إعدادات القراءة" }).click();
      const settings = phone ? page.getByRole("dialog", { name: "إعدادات القراءة" }) : page.locator('[popover][role="dialog"]');
      await expect(settings).toBeVisible();
      await animationsDone(settings);
      await screenshot(page, `reader-settings-${variant.name}`, { fullPage: false });
      if (phone) expect(await smallTargets(page, { root: "dialog[open]" }), "touch targets in the settings").toEqual([]);
      await page.keyboard.press("Escape");
      await expect(settings).toBeHidden();

      await page.getByRole("button", { name: "قائمة الفصول" }).click();
      const list = page.getByRole("dialog", { name: /فصول/ });
      await expect(list).toBeVisible();
      await animationsDone(list);
      await expect(list.locator('a[aria-current="true"]')).toContainText(LONG.title);
      await screenshot(page, `reader-list-${variant.name}`, { fullPage: false });
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();

      await bottomBar(page).getByRole("button", { name: /^تعليقات الفصل/ }).click();
      const comments = page.getByRole("dialog", { name: "3 تعليقات" });
      await expect(comments).toBeVisible();
      await expect(comments.getByText("بداية مشوّقة! متى الفصل القادم؟")).toBeVisible();
      await animationsDone(comments);
      await screenshot(page, `reader-comments-${variant.name}`, { fullPage: false });
      if (phone) expect(await smallTargets(page, { root: "dialog[open]" }), "touch targets in the comments").toEqual([]);
      if (!phone) {
        // Desktop: the chapter list is the start drawer (the right edge in RTL), the comments the end one (the left).
        const box = await comments.boundingBox();
        expect(box.x).toBeLessThanOrEqual(1);
        expect(Math.round(box.height)).toBe(variant.height);
      }
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The page themes on both site themes, at both widths: the text's contrast as design system §6 gives it.

const PAGE_THEMES = { light: 16.86, sepia: 7.51, dark: 11.85 };
for (const width of [390, 1440]) {
  for (const site of ["dark", "light"]) {
    test.describe(`page themes at ${width} on the ${site} site`, () => {
      test.use(contextOptions({ width, height: width < 600 ? 844 : 900, theme: site }));

      test("light, sepia, dark and custom recolour the page, bars and sheets", async ({ page, baseURL }) => {
        for (const [theme, ratio] of Object.entries(PAGE_THEMES)) {
          await openReader(page, baseURL, BOOK, LONG, { storage: { "sard-reader": JSON.stringify({ theme }) } });
          await expect(readerRoot(page)).toHaveAttribute("data-reader-theme", theme);
          await expectDocument(page, site);
          expect(await textContrast(page)).toBe(ratio);
          await settle(page);
          await screenshot(page, `reader-theme-${theme}-${width}-site-${site}`, { fullPage: false });
          // The chapter's end on this page: the end card and «روايات مشابهة» (SEO S6) in the page's colours.
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          const similar = page.getByRole("region", { name: "روايات مشابهة" });
          await expect(similar.getByRole("link")).toHaveCount(3);
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await settle(page);
          await screenshot(page, `reader-theme-${theme}-${width}-site-${site}-end`, { fullPage: false });
        }
        await openReader(page, baseURL, BOOK, LONG, { storage: { "sard-reader": JSON.stringify({ theme: "custom", custom: { page: "#1e2a38", ink: "#f2e8d5" } }) } });
        await expect(readerRoot(page)).toHaveCSS("background-color", "rgb(30, 42, 56)");
        expect(await textContrast(page)).toBeGreaterThan(4.5);
        await page.getByRole("button", { name: "إعدادات القراءة" }).click();
        await page.waitForTimeout(500);
        await screenshot(page, `reader-theme-custom-${width}-site-${site}`, { fullPage: false });
      });
    });
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The phase's own checks (one width each unless the layout differs).

test.describe("reader behaviour, phone", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  test("the old reader's settings are migrated once: theme, font, size, auto-next, custom colours, focus mode", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, {
      storage: {
        readerTheme: "sepia",
        readerFontFamily: "scheherazade",
        readerFontSize: "18",
        readerContinueReading: "true",
        readerCustomColors: "false",
        readerCustomBgColor: "#123456",
        readerCustomTextColor: "#FEDCBA",
        readerFocusMode: "false",
      },
    });
    const stored = await page.evaluate(() => ({
      reader: JSON.parse(localStorage.getItem("sard-reader")),
      old: ["readerTheme", "readerFontFamily", "readerFontSize", "readerContinueReading", "readerCustomColors", "readerCustomBgColor", "readerCustomTextColor", "readerFocusMode"].filter((key) => localStorage.getItem(key) !== null),
    }));
    // She sees what she saw: the old default 18 stays 18, at the old reader's line height 2.0 (18 / 36px).
    expect(stored.reader).toEqual({ theme: "sepia", font: "naskh", size: 18, lineHeight: 2, autoNext: true, focusMode: false, custom: { page: "#123456", ink: "#fedcba" } });
    expect(stored.old).toEqual([]);
    await expect(readerRoot(page)).toHaveAttribute("data-reader-theme", "sepia");
    const text = page.locator(".sard-block p").first();
    await expect(text).toHaveCSS("font-size", "18px");
    await expect(text).toHaveCSS("line-height", "36px");
    expect(await text.evaluate((p) => getComputedStyle(p).fontFamily)).toMatch(/^"?Noto Naskh Arabic/);
    await settle(page);
    await screenshot(page, "reader-migrated-18-390", { fullPage: false });

  });

  test("migrated custom colours in use stay in use, with Amiri at its size and focus mode", async ({ page, baseURL }) => {
    // Custom colours in use, focus mode on, Amiri at 24: theme custom with her colours, Amiri at 24 × 1.08.
    await openReader(page, baseURL, BOOK, LONG, {
      storage: { readerTheme: "dark", readerCustomColors: "true", readerCustomBgColor: "#203040", readerCustomTextColor: "#F0F0F0", readerFontFamily: "amiri", readerFontSize: "24", readerFocusMode: "true" },
    });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sard-reader")))).toEqual({
      theme: "custom",
      font: "amiri",
      size: 24,
      lineHeight: 2,
      autoNext: false,
      focusMode: true,
      custom: { page: "#203040", ink: "#f0f0f0" },
    });
    await expect(readerRoot(page)).toHaveAttribute("data-reader-theme", "custom");
    await expect(readerRoot(page)).toHaveCSS("background-color", "rgb(32, 48, 64)");
    await expect(page.locator(".sard-block p").first()).toHaveCSS("font-size", "25.9px");
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
  });

  test("the reading font is Noto Naskh 400 by default; bold is 700, italic leans with room; the selection colour", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, BLOCKS);
    await settle(page);
    const text = page.locator('p[data-paragraph-kind="text"]').first();
    const styles = await text.evaluate((p) => {
      const strong = p.querySelector("strong");
      const em = p.querySelector("em");
      return {
        family: getComputedStyle(p).fontFamily,
        weight: getComputedStyle(p).fontWeight,
        size: getComputedStyle(p).fontSize,
        strong: getComputedStyle(strong).fontWeight,
        italic: getComputedStyle(em).fontStyle,
        before: getComputedStyle(em).marginInlineStart,
        after: getComputedStyle(em).marginInlineEnd,
        selection: getComputedStyle(p, "::selection").backgroundColor,
        loaded: document.fonts.check('400 20px "Noto Naskh Arabic"', "كان"),
      };
    });
    expect(styles).toMatchObject({ weight: "400", size: "20px", strong: "700", italic: "italic", before: "5px", after: "2.4px", loaded: true });
    expect(styles.family).toMatch(/^"?Noto Naskh Arabic/);
    // accent-container of the dark page (#11263D).
    expect(styles.selection).toBe("rgb(17, 38, 61)");
    // The h1: the chapter's own title, bold, size + 6.
    await expect(page.locator("h1")).toHaveCSS("font-size", "26px");
    await expect(page.locator("h1")).toHaveCSS("font-weight", "700");

    // Blocks (§6): centered; quotes in a row joined into one bar; the scene break; the picture with its caption.
    await expect(page.locator('p[data-paragraph-kind="center"]')).toHaveCSS("text-align", "center");
    const quotes = page.locator('.sard-block[data-kind="quote"]');
    await expect(quotes).toHaveCount(2);
    await expect(quotes.first()).toHaveCSS("margin-bottom", "0px");
    await expect(quotes.first().locator("blockquote")).toHaveCSS("border-right-width", "3px");
    await expect(page.locator('[data-paragraph-kind="break"]')).toHaveAttribute("aria-label", "فاصل بين مشهدين");
    await expect(page.locator('figure[data-paragraph-kind="image"] figcaption')).toContainText("خريطة <b>المدينة</b> القديمة");
    await expect(page.getByText("نوع جديد يُعرض نصًا")).toBeVisible();
  });

  test("the bars hide while she reads and come back; a tap toggles them; the text never moves", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await settle(page);
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    const y = () => page.locator(".sard-block").nth(10).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    const before = await y();

    await scrollBy(page, 900);
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    await expect(bottomBar(page)).not.toHaveAttribute("data-visible", "");
    expect(await y()).toBe(before);
    await scrollBy(page, -300);
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    expect(await y()).toBe(before);

    // A tap on the text toggles them (not on a link or a button): on a paragraph in the middle of the screen.
    const point = await tapPoint(page);
    await page.touchscreen.tap(point.x, point.y);
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    await page.touchscreen.tap(point.x, point.y);
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    // The paragraph tapped shows its comment marker.
    await expect(page.locator(`[data-paragraph-id="${point.id}"] button[aria-label="تعليق على الفقرة"]`)).toHaveCSS("opacity", "1");
    expect(await y()).toBe(before);
  });

  test("focus mode: bars and markers away until a tap or Escape", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, { storage: { "sard-reader": JSON.stringify({ focusMode: true }) } });
    await settle(page);
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    // Hidden markers are out of the accessibility tree too: found by their label.
    const marker = page.locator('button[aria-label="3 تعليقات على الفقرة"]');
    await expect(marker).toHaveCSS("visibility", "hidden");
    await scrollBy(page, 600);
    await scrollBy(page, -300);
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    const point = await tapPoint(page);
    await page.touchscreen.tap(point.x, point.y);
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    await expect(marker).toHaveCSS("visibility", "visible");
    await page.keyboard.press("Escape");
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    await page.keyboard.press("Escape");
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    await screenshot(page, "reader-focus-mode-390", { fullPage: false });
  });

  test("auto-next is off by default: the end of a chapter never opens the next", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('section a[rel="next"]')).toContainText(`الفصل التالي: ${BLOCKS.title}`);
    await page.waitForTimeout(6500);
    expect(new URL(page.url()).pathname).toBe(decodeURI(readerPath(BOOK, LONG)).replace(BOOK.slug, encodeURIComponent(BOOK.slug)));
    await expect(page.locator("h1")).toHaveText(LONG.title);
  });

  test("auto-next on: a visible countdown on the next button, a cancel, then the next chapter", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, { storage: { "sard-reader": JSON.stringify({ autoNext: true }) } });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const next = page.locator('section a[rel="next"]');
    await expect(next).toContainText("الفصل التالي خلال");
    await screenshot(page, "reader-auto-next-390", { fullPage: false });
    // Opening something over the page (the comments, from the card) stops it: it never leaves a sheet she is using.
    await page.locator("section").getByRole("button", { name: /تعليق/ }).click();
    await expect(page.getByRole("dialog", { name: /تعليقات/ })).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.keyboard.press("Escape");
    await expect(next).toContainText(`الفصل التالي: ${BLOCKS.title}`);
    // Back to the card after scrolling away: it counts again; «إلغاء» stops it for this chapter.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(next).toContainText("الفصل التالي خلال");
    await page.locator("section").getByRole("button", { name: "إلغاء" }).click();
    await expect(next).toContainText(`الفصل التالي: ${BLOCKS.title}`);
    await page.waitForTimeout(6000);
    await expect(page.locator("h1")).toHaveText(LONG.title);

    await page.reload();
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(next).toContainText("الفصل التالي خلال");
    await expect(page.locator("h1")).toHaveText(BLOCKS.title, { timeout: 9000 });
  });

  test("the settings change the page at once and are saved; a weak custom pair is warned about", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "إعدادات القراءة" }).click();
    const sheet = page.getByRole("dialog", { name: "إعدادات القراءة" });
    await sheet.getByRole("radio", { name: /ورقي/ }).click();
    await expect(readerRoot(page)).toHaveAttribute("data-reader-theme", "sepia");
    await sheet.getByRole("button", { name: "تكبير الخط" }).click();
    await sheet.getByRole("button", { name: "زيادة تباعد الأسطر" }).click();
    await expect(page.locator(".sard-block p").first()).toHaveCSS("font-size", "21px");
    await expect(page.locator(".sard-block p").first()).toHaveCSS("line-height", "42px");
    await sheet.getByRole("radio", { name: "أميري" }).click();
    await expect(page.locator(".sard-block p").first()).toHaveCSS("font-size", "22.7px");
    await sheet.getByRole("switch", { name: "الانتقال التلقائي للفصل التالي" }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sard-reader")))).toMatchObject({ theme: "sepia", font: "amiri", size: 21, lineHeight: 2, autoNext: true });

    await sheet.getByRole("radio", { name: /مخصص/ }).click();
    await sheet.getByRole("textbox", { name: "رمز لون الخلفية" }).fill("#777777");
    await sheet.getByRole("textbox", { name: "رمز لون النص" }).fill("#999999");
    await sheet.getByRole("textbox", { name: "رمز لون النص" }).press("Enter");
    await expect(sheet.getByText("أقل من 4.5:1")).toBeVisible();
    await expect(readerRoot(page)).toHaveCSS("background-color", "rgb(119, 119, 119)");
    await screenshot(page, "reader-custom-warning-390", { fullPage: false });
  });

  test("paragraph comments: the marker opens its thread; a member posts, likes, replies, deletes and reports", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = readerState();
    const mine = { id: "cc000000-0000-4000-8000-0000000000aa", user: { id: ME.id, userName: ME.userName, displayName: ME.displayName, profilePhoto: null }, content: "تعليقي القديم", attachedImageUrl: null, likesCount: 0, isLikedByCurrentUser: false, createdAt: "2026-12-13T21:00:00.0000000Z", totalRepliesCount: 0, hasMoreReplies: false };
    state.threads[LONG.id] = [...state.threads[LONG.id], mine];
    await openReader(page, baseURL, BOOK, LONG, { state });
    // The chapter's comments button counts the chapter's own thread (commentsCount), never its paragraphs' (the API
    // counts top-level comments only: a paragraph comment or a reply leaves it as it is, a delete takes one off).
    // Read from its label: behind an open sheet the page is inert, out of the accessibility tree.
    const chapterCount = () => page.locator('nav[aria-label="التنقل بين الفصول"] button[aria-label^="تعليقات الفصل"]').getAttribute("aria-label");
    expect(await chapterCount()).toBe("تعليقات الفصل، 3 تعليقات");

    // The marker of the paragraph with three comments: its thread, the paragraph quoted.
    await page.getByRole("button", { name: "3 تعليقات على الفقرة" }).click();
    const thread = page.getByRole("dialog", { name: "تعليقات الفقرة" });
    await expect(thread).toBeVisible();
    await expect(thread.locator("blockquote")).toContainText(LONG.paragraphs[2].content.slice(0, 20));
    await expect(thread.getByText("هذه الجملة أبكتني.")).toBeVisible();
    await expect(thread.getByText("الكاتب")).toBeVisible();
    await screenshot(page, "reader-paragraph-thread-390", { fullPage: false });

    await thread.getByRole("textbox", { name: "اكتب تعليقًا…" }).fill("أجمل فقرة في الفصل");
    await thread.getByRole("button", { name: "إرسال" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "نُشر تعليقك" })).toBeVisible();
    expect(state.writes).toContain(`POST /api/comment/paragraph/${LONG.paragraphs[2].id}`);
    // Its marker counts her comment.
    // (The page behind the open sheet is inert, out of the accessibility tree: found by its label.)
    await expect(page.locator('button[aria-label="4 تعليقات على الفقرة"]')).toBeAttached();
    expect(await chapterCount(), "a paragraph's comment is not the chapter's").toBe("تعليقات الفصل، 3 تعليقات");

    // Like, then the chapter's comments: replies, a reply, delete her own, report someone else's.
    await thread.getByRole("button", { name: /^إعجاب/ }).first().click();
    expect(state.writes).toContain("POST /api/comment/cc000000-0000-4000-8000-000000000021/like");
    await page.keyboard.press("Escape");
    await expect(thread).toBeHidden();

    await bottomBar(page).getByRole("button", { name: /^تعليقات الفصل/ }).click();
    const chapterComments = page.getByRole("dialog", { name: /تعليقات$/ });
    await chapterComments.getByRole("button", { name: "عرض ردّين" }).click();
    await expect(chapterComments.getByText("يوم الجمعة إن شاء الله.")).toBeVisible();
    await chapterComments.getByRole("button", { name: "رد" }).first().click();
    await expect(chapterComments.getByText("الرد على")).toBeVisible();
    await expect.poll(() => focused(page)).toMatchObject({ tag: "textarea" });
    await page.keyboard.type("وأنا أنتظره");
    await chapterComments.getByRole("button", { name: "إرسال" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "نُشر ردّك" })).toBeVisible();
    expect(state.writes).toContain(`POST /api/comment/chapter/${LONG.id}`);
    expect(await chapterCount(), "a reply counts nowhere").toBe("تعليقات الفصل، 3 تعليقات");

    const own = chapterComments.locator("article").filter({ hasText: "تعليقي القديم" });
    await own.getByRole("button", { name: "خيارات التعليق" }).click();
    await page.getByRole("menuitem", { name: "حذف التعليق" }).click();
    await page.getByRole("alertdialog", { name: "حذف التعليق؟" }).getByRole("button", { name: "حذف التعليق" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "حُذف التعليق" })).toBeVisible();
    expect(state.writes).toContain("DELETE /api/comment/cc000000-0000-4000-8000-0000000000aa");
    await expect(chapterComments.getByText("تعليقي القديم")).toHaveCount(0);
    expect(await chapterCount(), "her deleted comment: one less").toBe("تعليقات الفصل، تعليقان");

    const other = chapterComments.locator("article").filter({ hasText: "This chapter was beautiful" });
    await other.getByRole("button", { name: "خيارات التعليق" }).click();
    await page.getByRole("menuitem", { name: "الإبلاغ عن التعليق" }).click();
    await expect(page.getByRole("dialog", { name: "الإبلاغ عن تعليق" })).toBeVisible();
  });

  test("a guest is asked to sign in to comment or like; a locked chapter asks her to sign in, a member to subscribe", async ({ page, context, baseURL }) => {
    const { state } = await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "12 تعليقًا على الفقرة" }).click();
    const thread = page.getByRole("dialog", { name: "تعليقات الفقرة" });
    await thread.getByRole("textbox", { name: "اكتب تعليقًا…" }).fill("تعليق");
    await thread.getByRole("button", { name: "إرسال" }).click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    expect(state.writes).toEqual([]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    // The locked next chapter goes through the gate: sign in first.
    await bottomBar(page).locator('a[rel="next"]').click();
    await openReader(page, baseURL, BOOK, BLOCKS);
    await bottomBar(page).locator('a[rel="next"]').click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);

    // A member subscribes from the locked chapter; its text then loads.
    await signIn(context, baseURL);
    const member = await openReader(page, baseURL, BOOK, LOCKED);
    await page.getByRole("button", { name: "اشترك الآن" }).click();
    const unlock = page.getByRole("dialog", { name: "الوصول المبكر" });
    await expect(unlock).toBeVisible();
    await unlock.getByRole("button", { name: /^اشترك/ }).click();
    await expect.poll(() => member.state.writes).toContain(`POST /api/novel/${BOOK.id}/privilege/subscribe`);
    await expect(page.locator(".sard-block p").first()).toBeVisible({ timeout: 15000 });
  });

  test("reading progress is sent for a member after a few seconds (mocked); never for a guest or a locked chapter", async ({ page, context, baseURL }) => {
    const guest = await openReader(page, baseURL, BOOK, LONG);
    await page.waitForTimeout(3600);
    expect(guest.state.writes).toEqual([]);

    await signIn(context, baseURL);
    const member = await openReader(page, baseURL, BOOK, LONG);
    await expect.poll(() => member.state.writes, { timeout: 8000 }).toContain(`POST /api/library/track-progress/${LONG.id}`);
    const locked = await openReader(page, baseURL, BOOK, LOCKED);
    await page.waitForTimeout(3600);
    expect(locked.state.writes.filter((write) => write.includes("track-progress"))).toEqual([]);
  });

  test("links from notifications: ?p= opens the paragraph's thread at it, ?comments the chapter's", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, { search: `?p=${LONG.paragraphs[15].id}` });
    const thread = page.getByRole("dialog", { name: "تعليقات الفقرة" });
    await expect(thread).toBeVisible();
    await page.keyboard.press("Escape");
    const top = await page.locator(`[data-paragraph-id="${LONG.paragraphs[15].id}"]`).evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThan(40);
    expect(top).toBeLessThan(200);

    await openReader(page, baseURL, BOOK, LONG, { search: "?comments=1" });
    await expect(page.getByRole("dialog", { name: "3 تعليقات" })).toBeVisible();
  });

  test("a long chapter list has a search by title (diacritics and alef forms don't matter); an empty thread says so", async ({ page, baseURL }) => {
    await preparePage(page, baseURL);
    const state = readerState();
    await readerApi(page, state);
    const many = Array.from({ length: 30 }, (_, i) => ({ ...BOOK_CHAPTERS[1], id: i === 0 ? LONG.id : `c1a2b3c4-0000-4000-8000-${String(100 + i).padStart(12, "0")}`, title: i === 0 ? LONG.title : i === 17 ? "أسرار الإسكندرية" : `فصل رقم ${i + 1}`, isLocked: false }));
    await page.route(new RegExp(`/api/novel/${BOOK.id}/chapter$`), (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(many) }));
    await page.goto(readerPath(BOOK, LONG));
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.getByRole("button", { name: "قائمة الفصول" }).click();
    const list = page.getByRole("dialog", { name: "30 فصلًا" });
    await expect(list).toBeVisible();
    await list.getByRole("searchbox", { name: "ابحث في عناوين الفصول" }).fill("اسرار الاسكندريه");
    await expect(list.getByRole("link")).toHaveCount(1);
    await expect(list.getByRole("link")).toContainText("أسرار الإسكندرية");
    await screenshot(page, "reader-list-search-390", { fullPage: false });
    await list.getByRole("searchbox", { name: "ابحث في عناوين الفصول" }).fill("لا يوجد");
    await expect(list.getByText("لا فصل بهذا العنوان")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto(readerPath(BOOK, BLOCKS));
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    // None of its own (its paragraphs have some): the end card asks for the first one.
    await page.locator("section").getByRole("button", { name: "اكتب أول تعليق" }).click();
    const empty = page.getByRole("dialog", { name: /تعليقات/ });
    await expect(empty.getByText("لا توجد تعليقات بعد")).toBeVisible();
    await expect(empty.getByText("كن أول من يشارك رأيه.")).toBeVisible();
  });

  test("weak custom colours: the settings stay legible on a built-in page", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, { storage: { "sard-reader": JSON.stringify({ theme: "custom", custom: { page: "#777777", ink: "#999999" } }) } });
    await page.getByRole("button", { name: "إعدادات القراءة" }).click();
    const sheet = page.getByRole("dialog", { name: "إعدادات القراءة" });
    await expect(sheet).toHaveAttribute("data-reader-theme", "light");
    await expect(sheet.getByText("أقل من 4.5:1")).toBeVisible();
    await animationsDone(sheet);
    await screenshot(page, "reader-custom-weak-settings-390", { fullPage: false });
  });

  test("a chapter that doesn't exist, and an id that can't be one: one h1, the way back", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await readerApi(page, readerState());
    await page.goto(`/novel/${encodeURIComponent(BOOK.slug)}/chapter/ffffffff-0000-4000-8000-000000000000`);
    await expect(page.getByRole("heading", { level: 1, name: "الفصل غير موجود" })).toBeVisible();
    await expect(page.getByRole("link", { name: "صفحة الرواية" })).toHaveAttribute("href", `/novel/${encodeURIComponent(BOOK.slug)}`);
    await expectOneH1(page);
    await page.goto(`/novel/${encodeURIComponent(BOOK.slug)}/chapter/1`);
    await expect(page.getByRole("heading", { level: 1, name: "الفصل غير موجود" })).toBeVisible();
    await screenshot(page, "reader-not-found-390", { fullPage: false });
    expect(guard.network.unmocked).toEqual([]);
  });

  test("a renamed novel's old address goes to the same chapter at the current one", async ({ page, baseURL }) => {
    await preparePage(page, baseURL);
    await readerApi(page, readerState());
    await page.goto(`/novel/${encodeURIComponent("b00c0-اسم-قديم")}/chapter/${BLOCKS.id}?comments=1`);
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    expect(decodeURIComponent(new URL(page.url()).pathname)).toBe(`/novel/${BOOK.slug}/chapter/${BLOCKS.id}`);
    expect(new URL(page.url()).search).toBe("?comments=1");
  });
});

test.describe("reader keyboard and motion, desktop", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("C10: the bars first, the arrows turn the page, Escape closes and gives focus back", async ({ page, baseURL }) => {
    await openReader(page, baseURL, NOVEL, NOVEL_CHAPTER);
    await page.keyboard.press("Tab");
    expect((await focused(page)).name).toBe("تخطَّ إلى المحتوى");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toMatchObject({ tag: "a", name: "العودة إلى الرواية" });

    for (const [label, opens] of [["قائمة الفصول", /فصول/], ["إعدادات القراءة", "إعدادات القراءة"]]) {
      await page.getByRole("button", { name: label }).focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: opens })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: opens })).toBeHidden();
      await expect.poll(async () => (await focused(page))?.name).toBe(label);
    }

    // In RTL the left arrow is the next chapter, the right arrow the previous one; a locked next goes through the gate.
    await openReader(page, baseURL, BOOK, LONG);
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
  });

  test("C11: under reduced motion the bars and sheets don't slide and nothing shimmers", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG, { reducedMotion: "reduce" });
    const duration = await topBar(page).evaluate((bar) => getComputedStyle(bar).transitionDuration);
    expect(parseFloat(duration)).toBeLessThanOrEqual(0.001);
    await scrollBy(page, 800);
    await expect(topBar(page)).not.toHaveAttribute("data-visible", "");
    await bottomBar(page).getByRole("button", { name: /^تعليقات الفصل/ }).click();
    const sheet = page.locator("dialog[open]");
    expect(parseFloat(await sheet.evaluate((el) => getComputedStyle(el).transitionDuration))).toBeLessThanOrEqual(0.001);
  });

  test("the chapter list drawer is at the start edge, the current chapter in view; a locked chapter goes through the gate", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "قائمة الفصول" }).click();
    const list = page.getByRole("dialog", { name: /فصول/ });
    await animationsDone(list);
    const box = await list.boundingBox();
    // On the right (the inline start in RTL), 360 wide, as tall as the screen.
    expect(box.x).toBeGreaterThan(1440 / 2);
    expect(Math.round(box.width)).toBe(360);
    expect(Math.round(box.height)).toBe(900);
    const rows = list.getByRole("link");
    await expect(rows).toHaveCount(BOOK_CHAPTERS.length);
    await expect(rows.last()).toHaveAttribute("href", readerPath(BOOK, LOCKED));
    await rows.last().click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    await expect(page.locator("h1")).toHaveText(LONG.title);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The Phase 1C review's fixes (qa/phase1c/review): the chapter's own comment count, the end card without the chapter
// list, the offline view, the short settings sheet, the hidden «+» that takes no taps, Back closing what is open, and
// «مكتبتي» in «المزيد».

const chapterReads = (state, chapter) => state.reads.filter((read) => read === `/api/novel/${BOOK.id}/chapter/${chapter.id}`).length;
const endCard = (page) => page.getByRole("region", { name: "نهاية الفصل" });

for (const variant of [{ name: "390", width: 390, height: 844 }, { name: "1440", width: 1440, height: 900 }]) {
  test.describe(`review fixes at ${variant.name}`, () => {
    test.use(contextOptions({ width: variant.width, height: variant.height, theme: "dark" }));

    test("the comments button and the end card count the chapter's own thread, not its paragraphs'", async ({ page, baseURL }) => {
      // LONG: 3 comments of its own, 18 with its paragraphs'.
      const { guard } = await openReader(page, baseURL, BOOK, LONG);
      await expect(bottomBar(page).getByRole("button", { name: "تعليقات الفصل، 3 تعليقات" })).toBeVisible();
      await endCard(page).scrollIntoViewIfNeeded();
      await expect(endCard(page).getByRole("button", { name: "3 تعليقات" })).toBeVisible();
      await settle(page);
      await screenshot(page, `review-counts-${variant.name}`, { fullPage: false });
      await endCard(page).getByRole("button", { name: "3 تعليقات" }).click();
      await expect(page.getByRole("dialog", { name: "3 تعليقات" })).toBeVisible();

      // BLOCKS: none of its own (4 on its paragraphs): no count, «اكتب أول تعليق», and its thread is empty.
      await openReader(page, baseURL, BOOK, BLOCKS);
      await expect(bottomBar(page).getByRole("button", { name: "تعليقات الفصل", exact: true })).toBeVisible();
      await expect(endCard(page).getByRole("button", { name: "اكتب أول تعليق" })).toBeVisible();
      expectClean(guard);
    });

    test("without the chapter list the end card says so and retries; it never says this is the last chapter", async ({ page, baseURL }) => {
      const state = readerState({ listDelayMs: 2500 });
      await openReader(page, baseURL, BOOK, LONG, { state });
      // While the list comes: a line where the next button goes, and nothing about the last chapter.
      await expect(endCard(page).locator('[aria-busy="true"]')).toBeAttached();
      await expect(page.getByText("وصلت إلى آخر فصل منشور")).toHaveCount(0);
      await expect(endCard(page).getByRole("link", { name: /^الفصل التالي/ })).toBeVisible({ timeout: 10000 });

      // The list fails (500, then the one retry): the end card says it and offers a retry that asks again.
      state.listDelayMs = 0;
      state.listFails = true;
      const { guard } = await openReader(page, baseURL, BOOK, LONG, { state });
      const card = endCard(page);
      await expect(card.getByText("تعذّر تحميل قائمة الفصول، فلا نعرف الفصل التالي بعد.")).toBeVisible({ timeout: 10000 });
      await expect(page.getByText("وصلت إلى آخر فصل منشور")).toHaveCount(0);
      await card.scrollIntoViewIfNeeded();
      await settle(page);
      await screenshot(page, `review-list-failed-${variant.name}`, { fullPage: false });
      state.listFails = false;
      await card.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(card.getByRole("link", { name: `الفصل التالي: ${BLOCKS.title}` })).toBeVisible();
      await expect(bottomBar(page).locator('a[rel="next"]')).toHaveAttribute("href", readerPath(BOOK, BLOCKS));
      // The list's 500s are the browser's own console lines; nothing else.
      expect(guard.errors.filter((line) => !/status of 500/.test(line))).toEqual([]);
      expect(guard.network.unmocked).toEqual([]);
    });

    test("offline: the next chapter says there is no connection (with the way back), and loads when it is back", async ({ page, context, baseURL }) => {
      const { state } = await openReader(page, baseURL, BOOK, LONG);
      await settle(page);
      await context.setOffline(true);
      await bottomBar(page).locator('a[rel="next"]').click();
      await expect(page.getByRole("heading", { level: 1, name: "تعذّر تحميل الفصل" })).toBeVisible();
      await expect(page.getByText("لا يوجد اتصال بالإنترنت.", { exact: false })).toBeVisible();
      await expect(page.getByRole("link", { name: "العودة إلى الرواية" }).first()).toHaveAttribute("href", `/novel/${encodeURIComponent(BOOK.slug)}`);
      await settle(page);
      await screenshot(page, `review-offline-${variant.name}`, { fullPage: false });
      expect(chapterReads(state, BLOCKS)).toBe(0);
      await context.setOffline(false);
      await expect(page.locator("h1")).toHaveText(BLOCKS.title);
      expect(chapterReads(state, BLOCKS)).toBe(1);
    });

    test("a migrated reader at the old 18 / 2.0", async ({ page, baseURL }) => {
      await openReader(page, baseURL, BOOK, LONG, { storage: { readerTheme: "dark", readerFontFamily: "noto", readerFontSize: "18", readerContinueReading: "false" } });
      const text = page.locator(".sard-block p").first();
      await expect(text).toHaveCSS("font-size", "18px");
      await expect(text).toHaveCSS("line-height", "36px");
      await settle(page);
      await screenshot(page, `review-migrated-18-${variant.name}`, { fullPage: false });
    });
  });
}

test.describe("review fixes, phone", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  test("the settings sheet takes half the screen at most: the text shows above it and changes as she sets it", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "إعدادات القراءة" }).click();
    const sheet = page.getByRole("dialog", { name: "إعدادات القراءة" });
    await animationsDone(sheet);
    const box = await sheet.boundingBox();
    expect(box.height).toBeLessThanOrEqual(844 / 2 + 1);
    const text = page.locator(".sard-block p").first();
    const textBox = await text.boundingBox();
    expect(textBox.y + 40, "the first lines show above the sheet").toBeLessThan(box.y);
    await sheet.getByRole("button", { name: /^تكبير/ }).click();
    await expect(text).toHaveCSS("font-size", "21px");
    await screenshot(page, "review-settings-short-390", { fullPage: false });
    // Its body scrolls to the last setting.
    await sheet.getByRole("switch", { name: /وضع التركيز/ }).scrollIntoViewIfNeeded();
    await expect(sheet.getByRole("switch", { name: /وضع التركيز/ })).toBeInViewport();
  });

  test("the hidden «+» takes no tap (the tap shows or hides the bars); shown on the tapped paragraph, it opens the thread", async ({ page, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await settle(page);
    const block = page.locator(".sard-block[data-paragraph-id]").filter({ has: page.locator('button[aria-label="تعليق على الفقرة"]') }).nth(1);
    await block.scrollIntoViewIfNeeded();
    const marker = block.locator('button[aria-label="تعليق على الفقرة"]');
    expect(await marker.evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).pointerEvents])).toEqual(["0", "none"]);
    const at = await marker.boundingBox();
    const before = await topBar(page).getAttribute("data-visible");
    await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect.poll(() => topBar(page).getAttribute("data-visible")).not.toBe(before);

    // A tap on the paragraph that brings the bars back shows its «+»; that one opens the paragraph's thread.
    if ((await topBar(page).getAttribute("data-visible")) === "") await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    const textBox = await block.locator("p").boundingBox();
    await page.touchscreen.tap(textBox.x + textBox.width / 2, textBox.y + 12);
    await expect(topBar(page)).toHaveAttribute("data-visible", "");
    await expect.poll(() => marker.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("auto");
    await marker.tap();
    await expect(page.getByRole("dialog", { name: "تعليقات الفقرة" })).toBeVisible();
  });

  test("Back closes the open sheet and stays on the chapter; a sheet closed otherwise leaves no extra step", async ({ page, baseURL }) => {
    const { state } = await openReader(page, baseURL, BOOK, LONG);
    await bottomBar(page).locator('a[rel="next"]').click();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    const blocksUrl = page.url();
    // Read part of the way down: no step of a sheet moves the page.
    await page.evaluate(() => window.scrollTo(0, 500));

    // Back with the chapter list, the settings or the comments open: it closes, the chapter and its address stay.
    for (const [open, sheet] of [
      [() => page.getByRole("button", { name: "قائمة الفصول" }).click(), page.getByRole("dialog", { name: /فصول/ })],
      [() => page.getByRole("button", { name: "إعدادات القراءة" }).click(), page.getByRole("dialog", { name: "إعدادات القراءة" })],
      [() => bottomBar(page).getByRole("button", { name: /^تعليقات الفصل/ }).click(), page.getByRole("dialog", { name: /تعليقات/ })],
    ]) {
      await open();
      await expect(sheet).toBeVisible();
      const scrolled = await page.evaluate(() => window.scrollY);
      await page.goBack();
      await expect(sheet).toBeHidden();
      await expect(page.locator("h1")).toHaveText(BLOCKS.title);
      expect(page.url()).toBe(blocksUrl);
      expect(await page.evaluate(() => window.scrollY), "Back doesn't scroll the page").toBe(scrolled);
    }

    // Closed with × or Escape, the sheet takes its step off: the next Back goes to the chapter before. (Wait for that
    // step to be gone: Playwright's goBack picks its entry when called, a person's Back comes after it.)
    const stepGone = () => expect.poll(() => page.evaluate(() => Boolean(window.history.state?.sardReaderPanel))).toBe(false);
    await page.getByRole("button", { name: "قائمة الفصول" }).click();
    await page.getByRole("dialog", { name: /فصول/ }).getByRole("button", { name: "إغلاق" }).click();
    await stepGone();
    await bottomBar(page).getByRole("button", { name: /^تعليقات الفصل/ }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await stepGone();
    await page.goBack();
    await expect(page.locator("h1")).toHaveText(LONG.title);

    // A chapter picked in the list: Back returns to the chapter with its list open again, then closes it.
    await page.goForward();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    await page.getByRole("button", { name: "قائمة الفصول" }).click();
    await page.getByRole("dialog", { name: /فصول/ }).getByRole("link", { name: new RegExp(LONG.title) }).click();
    await expect(page.locator("h1")).toHaveText(LONG.title);
    await page.goBack();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    await expect(page.getByRole("dialog", { name: /فصول/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog", { name: /فصول/ })).toBeHidden();
    await expect(page.locator("h1")).toHaveText(BLOCKS.title);
    await page.goBack();
    await expect(page.locator("h1")).toHaveText(LONG.title);

    // Each chapter was read once: closing sheets and going back refetched nothing.
    expect(chapterReads(state, LONG)).toBe(1);
    expect(chapterReads(state, BLOCKS)).toBe(1);
  });

  test("«المزيد» has «مكتبتي» for a member, not for a guest", async ({ page, context, baseURL }) => {
    await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "المزيد" }).click();
    await expect(page.getByRole("menuitem", { name: "صفحة الرواية" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "مكتبتي" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await signIn(context, baseURL);
    await openReader(page, baseURL, BOOK, LONG);
    await page.getByRole("button", { name: "المزيد" }).click();
    await expect(page.getByRole("menuitem", { name: "مكتبتي" })).toHaveAttribute("href", "/library");
  });
});

// Phase 7 review: the browser's theme-color while the reader is open is the page theme's surface, and when the reader
// closes it is the site's theme's as it is then. The site theme can change while she reads (the OS, with «تلقائي»):
// before the fix, leaving put back the colour of the theme the chapter was opened in (a light site with #121212).
test.describe("the theme-color across a site theme change while reading", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  const themeColor = (page) => page.locator('meta[name="theme-color"]').getAttribute("content").then((value) => value?.toUpperCase());

  for (const [readerTheme, whileDark, whileLight] of [
    [null, "#1B1B1B", "#FFFFFF"],
    ["sepia", "#F4ECD8", "#F4ECD8"],
  ]) {
    test(`page theme ${readerTheme ?? "following the site"}: the OS turns light, then she goes back to the novel`, async ({ page, baseURL }) => {
      const storage = readerTheme ? { "sard-reader": JSON.stringify({ theme: readerTheme }) } : undefined;
      const { guard } = await openReader(page, baseURL, NOVEL, NOVEL_CHAPTER, { storage });
      await expectDocument(page, "dark");
      await expect.poll(() => themeColor(page)).toBe(whileDark);

      await page.emulateMedia({ colorScheme: "light" });
      await expectDocument(page, "light");
      await expect.poll(() => themeColor(page)).toBe(whileLight);

      await page.getByRole("link", { name: "العودة إلى الرواية" }).first().click();
      await expect(page).toHaveURL(new RegExp(`/novel/${encodeURIComponent(NOVEL.slug)}$`));
      await expectDocument(page, "light");
      await expect.poll(() => themeColor(page)).toBe("#FFFFFF");
      expect(await page.evaluate(() => document.documentElement.style.backgroundColor)).toBe("");
      expectClean(guard);
    });
  }
});
