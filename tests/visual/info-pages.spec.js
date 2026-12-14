import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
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
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";
import { HELP_ARTICLES, HELP_TOPICS, SUPPORT_EMAIL } from "../../src/content/help-articles.js";
import { ANDROID_BETA_PAGE } from "../../src/content/android-beta-page.js";
import { LEGAL_PAGES, legalDisplayText } from "../../src/utils/legal-pages.js";
import { documentSections } from "../../src/pages/info/document.js";

// Phase 6A, the information pages (docs/design/page-inventory.md §5.0 and "Phase 6A"): the legal pages (/privacy, /terms,
// /guidelines), the help centre and its articles, the not-found page and /android, on the standard layout and the
// tokens. C4 screenshots in four variants (plus 768 and 1024), C5 a clean console, C7 one h1 with the page's text, C8
// real links, C10 keyboard (the table of contents, the help search, the gallery), C11 reduced motion, C12 touch targets,
// and the phase's own checks: the legal pages' table of contents (every `##` section, anchors that land, the section
// being read marked), the help centre lists only the articles that exist and no invented numbers, its search, one h1 per
// article, a helpful noindex not-found with search, home and popular links, and /android's iPhone section and its
// hero picture holding its box before it loads (the desktop CLS fix). The legal texts themselves, the head tags and the
// Android page's asserted texts are pinned by legal-pages.build, seo-meta.build and android-beta(.build).
//
// Touch targets (C12): links inside a sentence of the legal and help texts are exempt (WCAG 2.5.8, "inline"); every
// other control is checked.

const legalText = (page) =>
  legalDisplayText(readFileSync(new URL(`../../src/content/legal/${page.file}`, import.meta.url), "utf8"));

const PAGES = [
  ...LEGAL_PAGES.map((legal) => ({ name: legal.key, path: legal.path, h1: legalText(legal).match(/^# (.+)$/m)[1] })),
  { name: "help", path: "/help", h1: "تحتاج مساعدة؟ نحن هنا من أجلك." },
  { name: "help-article", path: "/help/article/recharge-points", h1: "كيفية شحن النقاط" },
  { name: "help-article-editor", path: "/help/article/rich-text-editor", h1: "استخدام محرر النصوص المتقدم" },
  { name: "help-article-missing", path: "/help/article/two-factor-auth", h1: "المقال غير موجود" },
  { name: "not-found", path: "/this-page-does-not-exist", h1: "الصفحة غير موجودة" },
  { name: "android", path: "/android", h1: "سرد على هاتفك" },
];

// Where the touch-target check looks on a phone: the page's controls, not the links inside sentences of a text.
const CONTROLS = {
  privacy: "main details",
  terms: "main details",
  guidelines: "main details",
  "help-article": "main header",
  "help-article-editor": "main header",
};

/** Opens a page and waits for its h1 and its network, then for the screenshot. */
const open = async (page, path) => {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await settle(page);
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`information pages at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const info of PAGES) {
      test(`${info.name}: one h1, real links, no sideways scroll, touch targets, clean`, async ({ page, baseURL }) => {
        const guard = await preparePage(page, baseURL);
        await open(page, info.path);
        await expectDocument(page, variant.theme);
        expect((await expectOneH1(page)).replace(/\s+/g, " ")).toBe(info.h1);
        expect(await badLinks(page), "links without a real href").toEqual([]);
        await expectNoHorizontalScroll(page);
        if (phone) {
          const root = CONTROLS[info.name] ?? "main";
          expect(await smallTargets(page, { root }), "touch targets under 44").toEqual([]);
        }
        // Nothing of the old help pages' invented numbers ("28.5K مشاهدة", helpful votes) or dead links.
        if (info.name.startsWith("help")) {
          const main = page.locator("main");
          await expect(main).not.toContainText("مشاهدة");
          await expect(main).not.toContainText("هل كانت هذه المقالة مفيدة");
          await expect(main).not.toContainText("منذ أسبوع");
          await expect(main.locator('a[href="/contact"], a[href="/community"], a[href*="twitter.com"]')).toHaveCount(0);
        }
        await screenshot(page, `info-${info.name}-${variant.name}`);
        expectClean(guard);
      });
    }
  });
}

// Spot checks at the two widths in between (C4).
for (const width of [768, 1024]) {
  test.describe(`information pages at ${width}`, () => {
    test.use(contextOptions({ width, height: 900, theme: width === 768 ? "light" : "dark" }));
    for (const info of PAGES.filter((item) => ["privacy", "help", "help-article", "not-found", "android"].includes(item.name))) {
      test(`${info.name}: no horizontal scroll, one h1, clean`, async ({ page, baseURL }) => {
        const guard = await preparePage(page, baseURL);
        await open(page, info.path);
        await expectOneH1(page);
        await expectNoHorizontalScroll(page);
        await screenshot(page, `info-${info.name}-${width}`);
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The legal pages: the table of contents.

test.describe("legal pages: table of contents", () => {
  for (const legal of LEGAL_PAGES) {
    test.describe(legal.key, () => {
      test.use(contextOptions({ width: 1440, height: 900, theme: "light" }));

      test(`${legal.path}: a link to every section, the anchors land, the section being read is marked`, async ({
        page,
        baseURL,
      }) => {
        const guard = await preparePage(page, baseURL);
        await open(page, legal.path);
        const { sections } = documentSections(legalText(legal));
        const toc = page.locator("main aside nav");
        await expect(toc).toBeVisible();
        const links = toc.getByRole("link");
        expect(await links.allTextContents()).toEqual(sections.map((section) => section.title));
        // Each link points at its section's h2, which is in the text with that anchor.
        for (const section of sections) {
          const heading = page.locator(`main article h2[id="${section.id}"]`);
          await expect(heading).toHaveText(section.title);
        }
        await expect(links.first()).toHaveAttribute("aria-current", "location");

        // Following a link brings its section under the header and marks it.
        const target = sections[Math.min(4, sections.length - 1)];
        await toc.getByRole("link", { name: target.title, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`#${encodeURIComponent(target.id)}$`));
        const heading = page.locator(`h2[id="${target.id}"]`);
        await expect(heading).toBeInViewport();
        const top = await heading.evaluate((element) => element.getBoundingClientRect().top);
        expect(top).toBeGreaterThanOrEqual(64);
        expect(top).toBeLessThan(160);
        await expect(toc.getByRole("link", { name: target.title, exact: true })).toHaveAttribute("aria-current", "location");
        await expect(toc.locator('[aria-current="location"]')).toHaveCount(1);
        await screenshot(page, `info-${legal.key}-toc-followed`, { fullPage: false });
        expectClean(guard);
      });
    });
  }

  test.describe("on a phone", () => {
    test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

    test("the contents card under the introduction opens, jumps and closes; the start column is not shown", async ({
      page,
      baseURL,
    }) => {
      const guard = await preparePage(page, baseURL);
      await open(page, "/terms");
      await expect(page.locator("main aside")).toBeHidden();
      const card = page.locator("main article details");
      await expect(card).toBeVisible();
      await expect(card).not.toHaveAttribute("open", "");
      // It sits after the introduction: under the h1, before the first section.
      const [cardTop, h1Bottom, firstSectionTop] = await page.evaluate(() => [
        document.querySelector("main article details").getBoundingClientRect().top,
        document.querySelector("main article h1").getBoundingClientRect().bottom,
        document.querySelector("main article h2").getBoundingClientRect().top,
      ]);
      expect(cardTop).toBeGreaterThan(h1Bottom);
      expect(cardTop).toBeLessThan(firstSectionTop);

      await card.locator("summary").click();
      await expect(card).toHaveAttribute("open", "");
      await screenshot(page, "info-terms-toc-open-390-dark", { locator: card, margin: 16 });
      const { sections } = documentSections(legalText(LEGAL_PAGES[1]));
      const target = sections[6];
      await card.getByRole("link", { name: target.title, exact: true }).click();
      await expect(card).not.toHaveAttribute("open", "");
      await expect(page.locator(`h2[id="${target.id}"]`)).toBeInViewport();
      expectClean(guard);
    });

    test("a link to a section opened from elsewhere lands on it once the text is drawn", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await page.goto("/privacy#9-حذف-حسابك");
      const heading = page.locator('h2[id="9-حذف-حسابك"]');
      await expect(heading).toHaveText("9. حذف حسابك");
      await expect(heading).toBeInViewport();
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
      expectClean(guard);
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The help centre and its articles.

test.describe("help centre", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("lists exactly the articles that exist, by topic, as real links; no invented numbers; a real contact", async ({
    page,
    baseURL,
  }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help");
    const main = page.locator("main");
    expect(await main.locator("h2").allTextContents()).toEqual([...HELP_TOPICS.map((topic) => topic.title), "لم تجد ما تبحث عنه؟"]);
    const hrefs = await main.locator('a[href^="/help/article/"]').evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(hrefs).toEqual(HELP_ARTICLES.map((article) => `/help/article/${article.id}`));
    for (const topic of HELP_TOPICS) {
      const card = main.locator(`section#${topic.key}`);
      expect(await card.locator("a").allTextContents()).toEqual(topic.articles.map((article) => article.title));
    }
    await expect(main).not.toContainText("المشاكل الشائعة");
    await expect(main).not.toContainText(/\d+(?:\.\d+)?K/);
    await expect(main.getByRole("link", { name: "تواصل مع فريق الدعم" })).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);

    // Every listed article opens: one h1, its title, and its own «# title» line is not repeated.
    for (const article of HELP_ARTICLES) {
      await page.goto(`/help/article/${article.id}`);
      await expect(page.locator("main h1")).toHaveText(article.title);
      await expect(page.locator("main article h2").first()).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("main article").getByRole("heading", { name: article.title, exact: true })).toHaveCount(1);
    }
    expectClean(guard);
  });

  test("search: every word, in titles and texts, Arabic normalized; popular searches; nothing found; clear", async ({
    page,
    baseURL,
  }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help");
    const field = page.getByRole("searchbox", { name: "ابحث في مقالات المساعدة" });
    const results = page.locator("main section[aria-labelledby='help-results']");

    await field.fill("نسيت كلمة المرور");
    await expect(results.getByRole("heading", { level: 2 })).toHaveText('نتائج البحث عن "نسيت كلمة المرور"');
    await expect(results.locator("a")).toHaveCount(2);
    expect(await results.locator("a").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual([
      "/help/article/change-password",
      "/help/article/create-account",
    ]);
    await expect(page.getByRole("status")).toHaveText("نتيجتان");
    // The topics make way for the results.
    await expect(page.locator("main section#wallet")).toHaveCount(0);
    await screenshot(page, "info-help-search-results-1440-dark");

    // ة/ه are the same letter for the search.
    await field.fill("كيفيه شحن");
    await expect(results.locator("a")).toHaveCount(1);
    await expect(results.locator("a")).toHaveAttribute("href", "/help/article/recharge-points");

    // A popular search fills the field and marks its chip.
    const chip = page.getByRole("button", { name: "نشر رواية" });
    await chip.click();
    await expect(field).toHaveValue("نشر رواية");
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(results.locator("a").first()).toBeVisible();

    // Nothing found: said so, the topics stay to browse, and «مسح البحث» empties the field and puts the cursor back.
    await field.fill("تويتر");
    await expect(results.getByText("لم نعثر على أي نتائج")).toBeVisible();
    await expect(page.locator("main section#wallet")).toBeVisible();
    await screenshot(page, "info-help-search-empty-1440-dark", { fullPage: false });
    await results.getByRole("button", { name: "مسح البحث" }).click();
    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await expect(results).toHaveCount(0);

    // Enter doesn't leave the page.
    await field.fill("المحفظة");
    await field.press("Enter");
    // Enter doesn't leave the page; the query is mirrored in ?q= so a reload keeps it.
    await expect(page).toHaveURL(/\/help\?q=/);
    await expect(results.locator("a")).toHaveCount(2);
    expectClean(guard);
  });

  test("an article: breadcrumbs back to the centre and its topic, related articles, the topic link lands", async ({
    page,
    baseURL,
  }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help/article/use-points");
    const crumbs = page.getByRole("navigation", { name: "مسار التنقل" });
    await expect(crumbs.getByRole("link", { name: "مركز المساعدة" })).toHaveAttribute("href", "/help");
    await expect(crumbs.getByRole("link", { name: "المحفظة والنقاط" })).toHaveAttribute("href", "/help#wallet");
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText("استخدام النقاط لفتح الفصول المميزة");
    const related = page.locator("main section[aria-labelledby='help-related']");
    await expect(related.locator("a")).toHaveText(["كيفية شحن النقاط"]);
    // A link to the site in the text stays in the app.
    await page.goto("/help/article/recharge-points");
    await page.locator("main article").getByRole("link", { name: "شروط الاستخدام" }).click();
    await expect(page).toHaveURL("/terms");
    await expect(page.locator("main article h1")).toHaveText("شروط الاستخدام");

    await page.goto("/help/article/use-points");
    await expect(page.locator("main h1")).toBeVisible();
    await crumbs.getByRole("link", { name: "المحفظة والنقاط" }).click();
    await expect(page).toHaveURL(/\/help#wallet$/);
    await expect(page.locator("section#wallet h2")).toBeInViewport();
    expectClean(guard);
  });

  test("an id the centre doesn't list: the not-found view, one h1, back to the centre", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help/article/two-factor-auth");
    await expect(page.locator("main h1")).toHaveText("المقال غير موجود");
    await expect(page.locator("main").getByRole("link", { name: "العودة إلى مركز المساعدة" })).toHaveAttribute("href", "/help");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The not-found page.

test.describe("not found", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "light" }));

  test("search, home, Discover, every genre and the main pages; the search goes to the results", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/no/such/page");
    const main = page.locator("main");
    await expect(main.getByRole("link", { name: "الصفحة الرئيسية" })).toHaveAttribute("href", "/");
    await expect(main.getByRole("link", { name: "اكتشف الروايات" })).toHaveAttribute("href", "/search");
    // Opened directly: no page of the site to go back to, so no «العودة للخلف».
    await expect(main.getByRole("button", { name: "العودة للخلف" })).toHaveCount(0);
    const genres = main.getByRole("group", { name: "الأنواع" }).getByRole("link");
    await expect(genres).toHaveCount(10);
    for (const href of await genres.evaluateAll((links) => links.map((a) => a.getAttribute("href")))) {
      expect(href).toMatch(/^\/genre\/[a-z-]+$/);
    }
    for (const href of ["/help", "/android", "/authorsbenefits", "/about"]) {
      await expect(main.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    const form = main.getByRole("search");
    await expect(form).toHaveAttribute("action", "/search");
    await form.getByRole("searchbox").fill("ظل");
    await form.getByRole("searchbox").press("Enter");
    await expect(page).toHaveURL(/\/search\?q=%D8%B8%D9%84$/);
    expectClean(guard);
  });

  test("reached from a page of the site: «العودة للخلف» returns to it", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help");
    await page.evaluate(() => {
      window.history.pushState({ ...window.history.state, idx: (window.history.state?.idx ?? 0) + 1 }, "", "/missing-page");
      window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
    });
    await expect(page.locator("main h1")).toHaveText("الصفحة غير موجودة");
    await page.locator("main").getByRole("button", { name: "العودة للخلف" }).click();
    await expect(page).toHaveURL(/\/help$/);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// /android: the iPhone section and the hero picture's box.

test.describe("android", () => {
  const { iphone } = ANDROID_BETA_PAGE;

  for (const variant of [
    { width: 390, height: 844, theme: "dark" },
    { width: 1440, height: 900, theme: "light" },
  ]) {
    test.describe(`${variant.width}`, () => {
      test.use(contextOptions(variant));

      test("the hero picture keeps its box before it arrives: nothing moves (CLS 0)", async ({ page, baseURL }) => {
        const guard = await preparePage(page, baseURL);
        // The pictures arrive late, as on a slow connection.
        await page.route(/\/app-screens\//, async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          await route.continue();
        });
        await page.addInitScript(() => {
          window.__shift = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        await page.goto("/android");
        const hero = page.locator("main img").first();
        await expect(page.locator("main h1")).toBeVisible();
        const before = await hero.boundingBox();
        const ratio = variant.width < 640 ? 4 / 3 : 16 / 9;
        expect(Math.abs(before.width / before.height - ratio)).toBeLessThan(0.02);
        await expect.poll(() => hero.evaluate((img) => img.complete && img.naturalWidth > 0), { timeout: 10000 }).toBe(true);
        await page.waitForTimeout(300);
        expect(await hero.boundingBox()).toEqual(before);
        expect(await page.evaluate(() => window.__shift)).toBeLessThan(0.01);
        expectClean(guard);
      });

      test("iPhone visitors: a link from the hero to an honest way in, three steps, reading on the website", async ({
        page,
        baseURL,
      }) => {
        const guard = await preparePage(page, baseURL);
        await open(page, "/android");
        const main = page.locator("main");
        const section = main.locator(`section#${iphone.id}`);
        await expect(section.getByRole("heading", { level: 2 })).toHaveText(iphone.heading);
        await expect(section.locator("ol > li p")).toHaveText(iphone.steps.map((step) => step.text));
        await expect(section.getByRole("link", { name: iphone.cta })).toHaveAttribute("href", "/");
        // No promise of an iPhone app or a date in it.
        await expect(section).not.toContainText(/قريب|سيصدر|قادم|موعد|App Store/);
        // Still exactly two Google Play links on the page (android-beta.spec.js).
        await expect(main.locator('a[href^="https://play.google.com/"]')).toHaveCount(2);

        await main.getByRole("link", { name: iphone.heroLink }).click();
        await expect(page).toHaveURL(new RegExp(`#${iphone.id}$`));
        await expect(section.getByRole("heading", { level: 2 })).toBeInViewport();
        await screenshot(page, `info-android-iphone-${variant.width}-${variant.theme}`, { locator: section, margin: 16 });
        expectClean(guard);
      });
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion.

test.describe("keyboard and motion", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("legal page: Tab reaches the contents in order, Enter follows a section, focus shows", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/guidelines");
    const { sections } = documentSections(legalText(LEGAL_PAGES[2]));
    const names = [];
    for (let index = 0; index < 40 && names.length < 60; index += 1) {
      await page.keyboard.press("Tab");
      const current = await focused(page);
      if (current) names.push(current.name);
      if (current?.name === sections[1].title) break;
    }
    const start = names.indexOf(sections[0].title);
    expect(start, `Tab order: ${names.join(" | ")}`).toBeGreaterThan(0);
    expect(names.slice(start)).toEqual([sections[0].title, sections[1].title]);
    expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page.locator(`h2[id="${sections[1].id}"]`)).toBeInViewport();
    expectClean(guard);
  });

  test("help: the search field and the topics by keyboard", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/help");
    const field = page.getByRole("searchbox", { name: "ابحث في مقالات المساعدة" });
    for (let index = 0; index < 30; index += 1) {
      await page.keyboard.press("Tab");
      if (await field.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(field).toBeFocused();
    await page.keyboard.type("قائمة");
    await expect(page.locator("main section[aria-labelledby='help-results'] a").first()).toBeVisible();
    await page.keyboard.press("Tab"); // the clear button
    await page.keyboard.press("Tab"); // the first popular search
    expect((await focused(page)).name).toBe("شحن النقاط");
    expectClean(guard);
  });

  test("android: the gallery's arrows by keyboard; the row scrolls with the arrow keys once focused", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/android");
    const gallery = page.getByRole("region", { name: "صور من التطبيق" });
    const next = page.getByRole("button", { name: "الصور التالية" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => gallery.evaluate((box) => box.scrollLeft)).toBeLessThan(-100);
    await expect(page.getByRole("button", { name: "الصور السابقة" })).toBeEnabled();
    await gallery.focus();
    await gallery.evaluate((box) => box.scrollTo({ left: 0 }));
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => gallery.evaluate((box) => box.scrollLeft)).toBeLessThan(0);
    expectClean(guard);
  });

  test("reduced motion: the contents card and the gallery move without animating", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/privacy");
    const chevron = page.locator("main article details summary svg").last();
    expect(await chevron.evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThanOrEqual(0.01);
    await page.locator("main article details summary").click();
    const durations = await page.evaluate(() =>
      document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0)
    );
    expect(durations.every((ms) => ms <= 1), `animation durations: ${durations.join(", ")}`).toBe(true);

    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "/android");
    const gallery = page.getByRole("region", { name: "صور من التطبيق" });
    await page.getByRole("button", { name: "الصور التالية" }).click();
    // At once: no smooth scroll to wait for.
    expect(await gallery.evaluate((box) => box.scrollLeft)).toBeLessThan(-100);
    expectClean(guard);
  });
});
