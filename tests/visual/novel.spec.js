import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  EARLY,
  EARLY_CHAPTERS,
  EMPTY,
  LONG,
  NOVEL,
  NOVEL_CHAPTER,
  SUPPORTERS,
  giftsFor,
  novelApi,
  novelPath,
  novelState,
  progressAt,
} from "./fixtures/novel-page.js";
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
import { novelDownloadFaq } from "../../src/utils/seo.js";
import { heroPreload } from "../../src/utils/novel-early.js";
import { chapterPath } from "../../src/pages/novel/details/novel-page.js";

// Phase 1B, the novel page (docs/design/page-inventory.md §5.0 and "Phase 1B"). C4 screenshots in four variants for the
// fixture novel and for a novel with early access, one with nothing published and one with a very long title (plus 768
// and 1024), C5 a clean console, C7 one h1 (the title), C8 real links, C10 keyboard (tabs, the «⋮» menu, the sheets),
// C11 reduced motion, C12 touch targets, and the phase's own checks: the LCP cover (eager, high priority, preloaded with
// the same files), the download question as the worker writes it, a member's «أكمل القراءة» and current chapter,
// early access (a locked chapter opens the subscription sheet), reviews (write, like, unlike, delete against mocks), the
// report and share sheets, and old slugs sent to the current one. Every write is answered by fixtures/novel-page.js and
// recorded; the harness refuses anything else.

const TOKEN = "sard-auth-token";

const signIn = async (context, baseURL, session = {}) => {
  setSession(session);
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Loads a novel's page and waits for its chapters (the first tab) and the shelves. */
const openNovel = async (page, novel, { search = "" } = {}) => {
  await page.goto(`${novelPath(novel)}${search}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(novel.title.trim());
  await page.waitForLoadState("networkidle");
};

const fullShot = async (page, name) => {
  await revealDeferred(page);
  await settle(page);
  await screenshot(page, name);
  await page.evaluate(() => window.scrollTo(0, 0));
  await screenshot(page, `${name}-top`, { fullPage: false });
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`novel page at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("guest: the fixture novel, one h1, real links, the LCP cover first, the download answer, clean", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      const state = novelState();
      await novelApi(page, state);
      await openNovel(page, NOVEL);
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe(NOVEL.title);

      // The cover is the LCP image: eager, high priority, the hero's sizes, and preloaded with the same files.
      const cover = page.locator("main img").first();
      await expect(cover).toHaveAttribute("loading", "eager");
      await expect(cover).toHaveAttribute("fetchpriority", "high");
      await expect(cover).toHaveAttribute("sizes", "(min-width:1024px) 240px, 144px");
      const preload = heroPreload(NOVEL);
      await expect(cover).toHaveAttribute("srcset", preload.srcset);
      expect(preload.srcset).toContain("https://www.sardnovels.com/cdn/covers/novel-covers/");
      await expect(page.locator(`link[rel="preload"][as="image"][imagesrcset="${preload.srcset}"]`)).toHaveCount(1);
      // Every other image waits until it comes near.
      const others = await page.locator("main img").evaluateAll((images) => images.slice(1).map((img) => img.getAttribute("loading")));
      expect(others.every((loading) => loading === "lazy")).toBe(true);

      // «آخر تحديث»: the newest chapter's day in the reader's time zone, as the chapter list dates it (here UTC; Tokyo is
      // below), with the exact UTC instant in <time datetime> (SEO S6).
      const updated = page.locator("main p").filter({ hasText: "آخر تحديث:" });
      await expect(updated).toHaveText("آخر تحديث: 28 نوفمبر 2026");
      await expect(updated.locator("time")).toHaveAttribute("datetime", "2026-11-28T19:42:10.551Z");

      // Breadcrumbs as the worker's trail; the author, the genres, every chapter and the shelves are real links.
      await expect(page.getByRole("navigation", { name: "مسار التنقل" }).getByRole("link")).toHaveText(["سرد", "روايات فانتازيا"]);
      await expect(page.locator('main a[href="/profile/layla-noor"]').first()).toBeVisible();
      await expect(page.locator('main a[href="/genre/fantasy"]')).toHaveCount(2); // the breadcrumb and the chip
      const chapterLinks = await page
        .locator('main ol a[href*="/chapter/"]')
        .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
      expect(chapterLinks).toHaveLength(3);
      for (const href of chapterLinks) expect(href).toMatch(/^\/novel\/3f9a2-.+\/chapter\/8d2e4f6a-/);
      expect(await badLinks(page), "links without a real href").toEqual([]);

      // Tabs: chapters (3), reviews (2), the wiki (3 entries).
      await expect(page.getByRole("tab")).toHaveText([/الفصول/, /المراجعات/, /الموسوعة/]);
      await expect(page.getByRole("tab", { name: "الفصول، 3" })).toHaveAttribute("aria-selected", "true");

      // The download question and answer, word for word as the worker's, «تطبيق سرد لأندرويد» linked to /android.
      const faq = novelDownloadFaq(NOVEL, { free: true });
      await expect(page.getByRole("heading", { level: 2, name: faq.question })).toBeVisible();
      await expect(page.getByRole("region", { name: faq.question })).toContainText(faq.answer);
      await expect(page.getByRole("region", { name: faq.question }).getByRole("link")).toHaveAttribute("href", "/android");

      // Supporters and recent gifts; the shelves of other novels, as the worker names them.
      await expect(page.getByRole("region", { name: "داعمو الكاتب" }).getByRole("listitem")).toHaveCount(SUPPORTERS.length);
      await expect(page.getByRole("region", { name: "الهدايا الأخيرة" })).toContainText(giftsFor(NOVEL)[0].message);
      await expect(page.getByRole("heading", { name: "روايات أخرى نشرها ليلى نور" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "روايات مشابهة" })).toBeVisible();
      const byAuthor = page.getByRole("region", { name: "روايات أخرى نشرها ليلى نور" }).getByRole("link");
      await expect(byAuthor).toHaveCount(3); // the novel itself and the one without chapters left out
      await expect(page.getByRole("region", { name: "روايات مشابهة" }).locator("li")).toHaveCount(6);

      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44 in the page").toEqual([]);
      await fullShot(page, `novel-${variant.name}`);
      expectClean(guard);
    });

    test("early access, nothing published and a very long title", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await novelApi(page, novelState());

      await openNovel(page, EARLY);
      await expect(page.getByText("اقرأ قبل الجميع")).toBeVisible();
      const locked = page.locator(`a[href="${novelPath(EARLY)}/chapter/${EARLY_CHAPTERS[3].id}"]`);
      await expect(locked).toContainText("يُتاح للجميع 24 ديسمبر 2026");
      await expect(locked.getByRole("img", { name: "فصل مقفل" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await fullShot(page, `novel-early-${variant.name}`);

      await openNovel(page, EMPTY);
      await expect(page.getByRole("tabpanel").getByText("لا توجد فصول منشورة بعد")).toBeVisible();
      await expect(page.getByText("آخر تحديث:")).toHaveCount(0); // no chapter, no date
      await expect(page.getByRole("button", { name: "لا توجد فصول منشورة بعد" }).first()).toBeDisabled();
      await expect(page.getByRole("tab")).toHaveText([/الفصول/, /المراجعات/]);
      await expect(page.getByRole("heading", { name: "لا توجد مراجعات بعد" })).toHaveCount(0); // reviews: only on its tab
      await expectNoHorizontalScroll(page);
      await fullShot(page, `novel-empty-${variant.name}`);

      await openNovel(page, LONG);
      expect(await expectOneH1(page)).toBe(LONG.title);
      await expectNoHorizontalScroll(page);
      await fullShot(page, `novel-long-${variant.name}`);
      expectClean(guard);
    });
  });
}

// Spot checks where the layout changes: 768 (one column, wider) and 1024 (the cover column; no third column yet).
for (const width of [768, 1024]) {
  test.describe(`novel page at ${width}`, () => {
    test.use(contextOptions({ width, height: 1024, theme: "dark" }));

    test("one column below lg, two from lg, no horizontal scroll", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await novelApi(page, novelState());
      await openNovel(page, EARLY);
      await expectNoHorizontalScroll(page);
      await fullShot(page, `novel-${width}`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// A member: her progress, her lists, her review.

test.describe("novel page, signed in", () => {
  test.use(contextOptions(VARIANTS[0])); // 390 dark

  test("«أكمل القراءة» opens the chapter she stopped at, marked «تقرأ الآن»; the ones before it read", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const state = novelState({ progress: { [EARLY.id]: progressAt(EARLY, 2) } });
    await novelApi(page, state);
    await openNovel(page, EARLY);
    const target = `${novelPath(EARLY)}/chapter/${EARLY_CHAPTERS[2].id}`;
    const continueLink = page.getByRole("link", { name: `أكمل القراءة: ${EARLY_CHAPTERS[2].title}` }).first();
    await expect(continueLink).toHaveAttribute("href", target);
    const current = page.locator('main ol a[aria-current="true"]');
    await expect(current).toHaveAttribute("href", target);
    await expect(current).toContainText("تقرأ الآن");
    await screenshot(page, "novel-member-continue-390", { fullPage: false });

    // Newest first, and back: the current chapter keeps its mark.
    await page.getByRole("button", { name: /ترتيب الفصول: الأقدم أولًا/ }).click();
    await expect(page.getByRole("tabpanel").locator("ol a").first()).toContainText(EARLY_CHAPTERS[4].title);
    await expect(current).toHaveAttribute("href", target);
    expectClean(guard);
  });

  test("a locked chapter opens the subscription sheet; subscribing unlocks the chapters", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const state = novelState();
    await novelApi(page, state);
    await openNovel(page, EARLY);
    await page.locator(`main ol a[href$="${EARLY_CHAPTERS[4].id}"]`).click();
    const sheet = page.getByRole("dialog", { name: "الوصول المبكر" });
    await expect(sheet).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${encodeURIComponent(EARLY.slug)}$`)); // the link didn't navigate
    await expect(sheet.getByRole("timer")).toBeVisible();
    await screenshot(page, "novel-subscribe-sheet-390", { fullPage: false });
    await sheet.getByRole("button", { name: "اشترك مقابل 500 نقطة" }).click();
    await expect(sheet.getByRole("status")).toContainText("تم الاشتراك بنجاح");
    await expect(sheet).toBeHidden({ timeout: 5000 });
    expect(state.writes).toEqual([`POST /api/novel/${EARLY.id}/privilege/subscribe`]);
    await expect(page.getByText("أنت مشترك في الوصول المبكر")).toBeVisible();
    expectClean(guard);
  });

  test("reviews: like and unlike, write one (the four criteria), then delete it after confirming", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const state = novelState({ novels: [{ ...NOVEL, author: { ...NOVEL.author, id: "someone-else" } }, EARLY, EMPTY, LONG] });
    await novelApi(page, state);
    await openNovel(page, NOVEL);
    await page.getByRole("tab", { name: /المراجعات/ }).click();
    const like = page.getByRole("button", { name: /^أعجبني، / }).first();
    await expect(like).toHaveAttribute("aria-pressed", "false");
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "false");

    await page.getByRole("button", { name: "اكتب مراجعة" }).click();
    const sheet = page.getByRole("dialog", { name: "قيّم الرواية" });
    await expect(sheet).toBeVisible();
    const publish = sheet.getByRole("button", { name: "نشر المراجعة" });
    await expect(publish).toBeDisabled();
    for (const [criterion, stars] of [["جودة الكتابة", "5 نجوم"], ["استقرار التحديثات", "4 نجوم"], ["بناء الشخصيات", "5 نجوم"], ["بناء العالم القصصي", "3 نجوم"]]) {
      await sheet.getByRole("radiogroup", { name: criterion }).getByRole("radio", { name: stars }).click();
    }
    await sheet.getByRole("textbox", { name: "اكتب رأيك (اختياري)" }).fill("رواية جميلة");
    await sheet.getByRole("switch", { name: "تحتوي على حرق للأحداث" }).click();
    await screenshot(page, "novel-review-sheet-390", { fullPage: false });
    await publish.click();
    await expect(sheet).toBeHidden();
    expect(state.myReview.body).toEqual({
      writingQualityScore: 5,
      updatingStabilityScore: 4,
      characterDevelopmentScore: 5,
      worldBuildingScore: 3,
      isSpoiler: true,
      content: "رواية جميلة",
    });
    await expect(page.getByText("مراجعتك", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "خيارات المراجعة" }).first().click();
    await page.getByRole("menuitem", { name: "حذف مراجعتي" }).click();
    const confirm = page.getByRole("alertdialog", { name: "حذف مراجعتك؟" });
    await expect(confirm).toBeVisible();
    await screenshot(page, "novel-review-delete-390", { fullPage: false });
    await confirm.getByRole("button", { name: "حذف" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByText("مراجعتك", { exact: true })).toHaveCount(0);
    // The «⋮» that had focus left with the review: focus is on «اكتب مراجعة», not on <body>.
    await expect(page.getByRole("button", { name: "اكتب مراجعة" })).toBeFocused();
    const reviewWrites = state.writes.filter((write) => !write.includes("/like") && !write.includes("/unlike"));
    expect(reviewWrites).toEqual([`POST /api/${NOVEL.id}`, `DELETE /api/${NOVEL.id}`]);
    expect(state.writes.filter((write) => /\/(like|unlike)$/.test(write))).toEqual([
      `POST /api/${NOVEL.id}/reviews/${"de57bb79-aee6-463d-7a3f-08de485ed801"}/like`,
      `DELETE /api/${NOVEL.id}/reviews/${"de57bb79-aee6-463d-7a3f-08de485ed801"}/unlike`,
    ]);
    expectClean(guard);
  });

  // Phase 1B review (M1): the novel is cached by its chapter, so the route asks for nothing early, and the request after
  // a review is a real one: the counts follow the API.
  test("from a chapter to its novel, then a review: no second GET, and the count follows the API", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const state = novelState({ novels: [{ ...NOVEL, author: { ...NOVEL.author, id: "someone-else" } }, EARLY, EMPTY, LONG] });
    await novelApi(page, state);
    const novelGets = () => state.reads.filter((path) => path === `/api/novel/${NOVEL.slug}`).length;
    await page.goto(chapterPath(NOVEL.slug, NOVEL_CHAPTER.id));
    await expect.poll(() => state.reads.some((path) => path.endsWith(`/chapter/${NOVEL_CHAPTER.id}`))).toBe(true);
    await page.waitForLoadState("networkidle");
    expect(novelGets()).toBe(1);

    // The reader's link back to the novel, in the app (no reload); the slug encoded since Phase 1C, as the worker's.
    await page.locator(`a[href="/novel/${encodeURIComponent(NOVEL.slug)}"]`).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NOVEL.title.trim());
    await page.waitForLoadState("networkidle");
    expect(novelGets(), "the cached novel is not asked for again").toBe(1);
    expect(await page.evaluate(() => Object.keys(window.__sardEarly ?? {}))).toEqual([]);
    const reviewsTab = page.getByRole("tab", { name: /المراجعات/ });
    await expect(reviewsTab).toContainText("2");

    await reviewsTab.click();
    await page.getByRole("button", { name: "اكتب مراجعة" }).click();
    const sheet = page.getByRole("dialog", { name: "قيّم الرواية" });
    for (const criterion of ["جودة الكتابة", "استقرار التحديثات", "بناء الشخصيات", "بناء العالم القصصي"]) {
      await sheet.getByRole("radiogroup", { name: criterion }).getByRole("radio", { name: "5 نجوم" }).click();
    }
    await sheet.getByRole("button", { name: "نشر المراجعة" }).click();
    await expect(sheet).toBeHidden();
    await expect(reviewsTab).toContainText("3");
    expect(novelGets(), "one GET after the review, answered by the API").toBe(2);
    expectClean(guard);
  });

  test("the gift sheet, the report sheet and the share sheet", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const state = novelState();
    await novelApi(page, state);
    await openNovel(page, EARLY);

    await page.getByRole("button", { name: "إرسال هدية" }).click();
    const gift = page.getByRole("dialog", { name: `إرسال هدية إلى ${EARLY.title}` });
    await expect(gift).toBeVisible();
    await expect(gift.getByRole("radio", { name: /وردة/ })).toBeFocused();
    await gift.getByRole("radio", { name: /تاج/ }).click();
    await gift.getByRole("button", { name: "زيادة العدد" }).click();
    await expect(gift.getByText("2,000 نقطة").last()).toBeVisible();
    await screenshot(page, "novel-gift-sheet-390", { fullPage: false });
    await gift.getByRole("button", { name: "إرسال الهدية" }).click();
    await expect(gift).toBeHidden();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: `تم إرسال 2x تاج إلى ${EARLY.title} بنجاح!` })).toBeVisible();

    await page.getByRole("button", { name: "خيارات أخرى" }).click();
    await expect(page.getByRole("menuitem", { name: "موسوعة الرواية" })).toHaveAttribute("href", `/novel/${EARLY.id}/wikipedia`);
    await page.getByRole("menuitem", { name: "الإبلاغ عن الرواية" }).click();
    const report = page.getByRole("dialog", { name: "الإبلاغ عن رواية" });
    await expect(report).toBeVisible();
    await report.getByText("محتوى مزعج أو إعلاني").click();
    await screenshot(page, "novel-report-sheet-390", { fullPage: false });
    await report.getByRole("button", { name: "إرسال البلاغ" }).click();
    await expect(report).toBeHidden();

    await page.getByRole("button", { name: "مشاركة" }).click();
    const share = page.getByRole("dialog", { name: "مشاركة الرواية" });
    await expect(share).toBeVisible();
    await expect(share.getByRole("textbox", { name: "رابط المشاركة" })).toHaveValue(`https://www.sardnovels.com/novel/${EARLY.slug}`);
    await screenshot(page, "novel-share-sheet-390", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(share).toBeHidden();

    expect(state.writes).toEqual(["POST /api/gift/send", "POST /api/reports"]);
    expectClean(guard);
  });
});

// «آخر تحديث» in the reader's own day, the same as the chapter list's dates: the newest chapter came out on 28 November
// at 19:42 UTC, 29 November in Tokyo. The worker's page writes the UTC day (it dates nothing else).
test.describe("novel page in another time zone", () => {
  test.use({ ...contextOptions(VARIANTS[0]), timezoneId: "Asia/Tokyo" });

  test("«آخر تحديث» and the newest chapter's row are the same local day; the instant stays UTC", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await openNovel(page, NOVEL);
    const updated = page.locator("main p").filter({ hasText: "آخر تحديث:" });
    await expect(updated).toHaveText("آخر تحديث: 29 نوفمبر 2026");
    await expect(updated.locator("time")).toHaveAttribute("datetime", "2026-11-28T19:42:10.551Z");
    await expect(page.locator('main ol time[datetime="2026-11-28T19:42:10.551Z"]')).toHaveText("29 نوفمبر 2026");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10: keyboard. In RTL the left arrow goes to the next tab; the «⋮» menu opens, moves and closes back on its button;
// a sheet keeps focus inside and gives it back.

test.describe("novel page by keyboard", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark

  test("tabs, the «⋮» menu and the sign-in sheet", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await openNovel(page, NOVEL);

    // Tab from the page's start reaches the main button before the heading's links (the cover column comes first).
    await page.evaluate(() => window.scrollTo(0, 0));
    const order = [];
    for (let index = 0; index < 30 && order.length < 12; index += 1) {
      await page.keyboard.press("Tab");
      const now = await focused(page);
      if (now && (await page.evaluate(() => Boolean(document.activeElement.closest("main"))))) order.push(now.name);
    }
    const start = order.indexOf("ابدأ القراءة");
    const author = order.indexOf("ليلى نور");
    expect(start).toBeGreaterThan(-1);
    expect(author).toBeGreaterThan(start);

    const chapters = page.getByRole("tab", { name: /الفصول/ });
    await chapters.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: /المراجعات/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: /المراجعات/ })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: /الموسوعة/ })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("tabpanel").getByRole("link", { name: "سيف بن الحدّاد" })).toBeVisible();
    await screenshot(page, "novel-wiki-tab-1440", { locator: page.getByRole("tabpanel"), margin: 16 });

    const more = page.getByRole("button", { name: "خيارات أخرى" });
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "موسوعة الرواية" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "الإبلاغ عن الرواية" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();

    const add = page.getByRole("button", { name: "أضف لقائمة القراءة" });
    await add.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("لإضافة رواية إلى قائمة القراءة");
    for (let index = 0; index < 5; index += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page)).inDialog).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(add).toBeFocused();
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion.

test.describe("novel page with reduced motion", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("nothing slides: the page and an open sheet", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
    await novelApi(page, novelState());
    await openNovel(page, NOVEL);
    await settle(page);
    await page.getByRole("button", { name: "مشاركة" }).click();
    await expect(page.getByRole("dialog", { name: "مشاركة الرواية" })).toBeVisible();
    const longest = await page.evaluate(() =>
      Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
    );
    expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Old slugs (docs/seo/spa-followups.md §5a): a renamed novel's old address is replaced by its current one, the query
// (and the chapter, on the chapter route) kept; no such novel: the not-found view.

test.describe("old slugs", () => {
  test.use(contextOptions(VARIANTS[0]));

  // The browser logs the API's 404 for the old slug; nothing else may reach the console.
  const without404 = (guard) => guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/404/.test(line)));

  test("a renamed novel's old slug goes to the current one, query kept", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await page.goto(`/novel/${encodeURIComponent("E0A1B-الاسم-القديم")}?utm_source=x`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(EARLY.title);
    expect(new URL(page.url()).pathname).toBe(novelPath(EARLY));
    expect(new URL(page.url()).search).toBe("?utm_source=x");
    // Replaced, not added: Back leaves the page rather than returning to the old address.
    without404(guard);
    expectClean(guard);
  });

  test("on the chapter route, the same chapter of the current slug", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    const chapterId = EARLY_CHAPTERS[1].id.toUpperCase();
    await page.goto(`/novel/${encodeURIComponent("e0a1b-قديم")}/chapter/${chapterId}`);
    await expect.poll(() => decodeURIComponent(new URL(page.url()).pathname)).toBe(`/novel/${EARLY.slug}/chapter/${chapterId.toLowerCase()}`);
    without404(guard);
    guard.errors.splice(0, guard.errors.length, ...guard.errors.filter((line) => !/chapter/i.test(line)));
    expect(guard.network.blocked).toEqual([]);
  });

  test("on the supporters page, the current slug's supporters", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await page.goto(`/novel/${encodeURIComponent("e0a1b-قديم")}/supporters?from=x`);
    await expect.poll(() => decodeURIComponent(new URL(page.url()).pathname)).toBe(`/novel/${EARLY.slug}/supporters`);
    expect(new URL(page.url()).search).toBe("?from=x");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(EARLY.title);
    without404(guard);
    expectClean(guard);
  });

  test("no novel with that prefix: the not-found view, one h1", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await page.goto(`/novel/${encodeURIComponent("d4444-لا-توجد")}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("الرواية غير موجودة");
    expect(await expectOneH1(page)).toBe("الرواية غير موجودة");
    await expect(page.getByRole("link", { name: "الصفحة الرئيسية", exact: true })).toHaveAttribute("href", "/");
    await screenshot(page, "novel-not-found-390", { fullPage: false });
    without404(guard);
    expectClean(guard);
  });
});
