/* Reviewer's spec for Phase 2B (not committed). Writes findings to stdout and screenshots to VISUAL_SCREENS_DIR. */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { ENTRIES, ENTRY_ID, NOVEL, SECTIONS, wikiApi, wikiState } from "./fixtures/wiki.js";
import { novelApi, novelState, novelPath } from "./fixtures/novel-page.js";
import {
  VARIANTS,
  badLinks,
  contextOptions,
  expectNoHorizontalScroll,
  expectOneH1,
  focused,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

const TOKEN = "sard-auth-token";
const WIKI = `/novel/${NOVEL.id}/wikipedia`;
const ENTRY = `${WIKI}/${ENTRY_ID}`;
const h1 = (page) => page.getByRole("heading", { level: 1 });
const chips = (page) => page.getByRole("radiogroup", { name: "أقسام الموسوعة" });

const signIn = async (context, baseURL, { author = false } = {}) => {
  setSession({ author });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};
const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await wikiApi(page, wikiState(overrides));
  return { guard, state };
};
const log = (...args) => console.log("[review]", ...args);

// ---------------------------------------------------------------------------------------------------------------------
// 1. View counting: which requests count a novel view (GET /api/novel/{slug} and GET /api/novel/by-id/{id}).

test.describe("view-counting requests", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("novel page -> wiki -> entry -> back, and a direct landing on an entry", async ({ page, baseURL }) => {
    await preparePage(page, baseURL);
    await novelApi(page, novelState());
    await wikiApi(page, wikiState());
    const counted = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.host !== "api-sareed.runasp.net" || request.method() !== "GET") return;
      const path = decodeURIComponent(url.pathname);
      if (/^\/api\/novel\/by-id\//.test(path) || /^\/api\/novel\/[^/]+$/.test(path)) counted.push(path);
    });
    await page.goto(novelPath(NOVEL));
    await expect(h1(page)).toHaveText(NOVEL.title.trim());
    await page.waitForLoadState("networkidle");
    log("after novel page:", JSON.stringify(counted));
    // In-app navigation to the wiki (as a reader does from the novel page's wiki tab / menu).
    await page.getByRole("tab", { name: /الموسوعة/ }).click();
    await page.getByRole("link", { name: /عرض الموسوعة/ }).click();
    await expect(h1(page)).toBeVisible();
    await page.waitForLoadState("networkidle");
    log("after client-side nav to the wiki:", JSON.stringify(counted));
    await page.getByRole("list", { name: /^مداخل / }).getByRole("link").first().click();
    await page.waitForLoadState("networkidle");
    await page.goBack();
    await page.waitForLoadState("networkidle");
    log("after entry and back:", JSON.stringify(counted));
    const byId = counted.filter((path) => path.startsWith("/api/novel/by-id/"));
    // Fix round (finding 1): the wiki pages make no request for the novel (it would count a view).
    expect(byId.length, "by-id requests on the in-app path").toBe(0);

    counted.length = 0;
    await page.goto(ENTRY);
    await expect(h1(page)).toHaveText("سيف بن الحدّاد");
    await page.waitForLoadState("networkidle");
    log("direct landing on an entry:", JSON.stringify(counted));
    expect(counted, "requests that count a view on a direct landing").toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 2. XSS probes through every author-written field the two pages render.

const PROBE = (n) => `<img src=x onerror="window.__xss=(window.__xss||[]).concat(${n})">`;

test.describe("author HTML and text: no script runs", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("article, caption, names, attributes, sections", async ({ page, baseURL }) => {
    const dialogs = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      dialog.dismiss();
    });
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    const full = entries[0];
    full.name = `سيف ${PROBE(1)}`;
    full.shortDescription = `وصف ${PROBE(2)}`;
    full.role = `دور ${PROBE(3)}`;
    full.section = `شخصيات`;
    full.attributes = { [`مفتاح ${PROBE(4)}`]: `قيمة ${PROBE(5)}`, قائمة: [PROBE(6), "<script>window.__xss=7</script>"] };
    full.articles = [
      {
        id: "a1",
        title: `عنوان ${PROBE(8)}`,
        content: [
          `<h1 onclick="window.__xss=9" id="probe-h1" class="x" title="t">عنوان المؤلف</h1>`,
          `<p>نص <a href="javascript:window.__xss=10">رابط</a> ${PROBE(11)}</p>`,
          `<script>window.__xss=12</script>`,
          `<svg><script>window.__xss=13</script></svg>`,
          `<math><mtext><table><mglyph><style><img src=x onerror="window.__xss=14"></style></mglyph></table></mtext></math>`,
          `<form><button formaction="javascript:window.__xss=15">زر</button></form>`,
          `<iframe srcdoc="<script>parent.__xss=16</script>"></iframe>`,
          `<noscript><p title="</noscript><img src=x onerror=window.__xss=17>"></noscript>`,
          `<h2><img src=x onerror="window.__xss=18">عنوان</h2>`,
          `<p style="position:fixed;inset:0;z-index:9999;background:rgba(255,0,0,.3)" data-probe-style>غطاء</p>`,
          `<a href="https://example.com" target="_blank">خارجي</a>`,
        ].join(""),
      },
      { id: "a2", title: "", content: `<h2>بلا عنوان</h2><p>نص مقالة بلا عنوان.</p>` },
    ];
    full.galleryImages = [
      { id: "g1", imageUrl: "https://pub.example/1.png", caption: `تعليق ${PROBE(19)}` },
      { id: "g2", imageUrl: `javascript:window.__xss=20`, caption: "لا" },
      { id: "g3", imageUrl: `https://pub.example/x" onerror="window.__xss=21`, caption: "اقتباس" },
    ];
    full.relationships = [
      { id: "r1", targetEntityId: entries[1].id, targetEntityName: `نوار ${PROBE(22)}`, targetEntityImage: `javascript:alert(1)`, label: "x", reverseLabel: `صفة ${PROBE(23)}` },
    ];
    full.imageUrl = `javascript:window.__xss=24`;
    const sections = SECTIONS.map((section) => ({ ...section }));
    sections.push({ id: "6a7b8c9d-0e1f-4a2b-8c3d-000000000099", name: `قسم ${PROBE(25)}`, icon: "book" });
    entries.push({ ...structuredClone(entries[1]), id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000098", section: `قسم ${PROBE(25)}`, name: `مدخل ${PROBE(26)}` });

    const { guard } = await prepare(page, baseURL, {}, { entries, sections });
    await page.goto(ENTRY);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20000 });
    await settle(page);
    // Open the gallery viewer too (captions there).
    await page.getByRole("button", { name: "عرض الصورة 1 من 1" }).click().catch(() => {});
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");
    const article = await page.locator("[data-entry-prose]").first().innerHTML();
    log("sanitised article HTML:", article.slice(0, 1500));
    const styleProbe = await page.locator("[data-probe-style]").count();
    const styleKept = styleProbe ? await page.locator("[data-probe-style]").getAttribute("style") : null;
    log("style attribute kept on author HTML:", styleKept);
    const headings = await page.evaluate(() =>
      [...document.querySelectorAll("main h1, main h2, main h3, main h4, main h5, main h6")].map((h) => `${h.tagName}:${h.textContent.trim().slice(0, 30)}`)
    );
    log("entry outline:", JSON.stringify(headings));
    await screenshot(page, "xss-entry-1440", { fullPage: false });

    await page.goto(WIKI);
    await expect(chips(page)).toBeVisible({ timeout: 20000 });
    await chips(page).getByRole("radio").last().click();
    await settle(page);
    await screenshot(page, "xss-wiki-1440", { fullPage: false });
    const xss = await page.evaluate(() => window.__xss ?? null);
    log("window.__xss:", JSON.stringify(xss), "dialogs:", JSON.stringify(dialogs));
    expect(xss).toBeNull();
    expect(dialogs).toEqual([]);
    log("guard errors:", JSON.stringify(guard.errors.slice(0, 5)));
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 3. The section guard: does a stale first page let her rename / delete a section that just got its first entry?

test.describe("section guard race", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("first entry in an empty section, edit opened while the section's entries refetch", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: true });
    const { state } = await prepare(page, baseURL, {}, { author: true });
    await page.goto(WIKI);
    await expect(chips(page)).toBeVisible({ timeout: 20000 });
    await chips(page).getByRole("radio", { name: "الأشياء" }).click();
    await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
    // Hold the entries' refetch (a slow API), then add the section's first entry.
    let release;
    state.hold.entries = new Promise((resolve) => (release = resolve));
    await page.getByRole("button", { name: "إضافة مدخل" }).first().click();
    const sheet = page.getByRole("dialog", { name: /مدخل جديد/ });
    await sheet.getByRole("textbox", { name: "الاسم" }).fill("سيف النار");
    await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
    await expect(sheet).toBeHidden();
    // The refetch hangs. Fix round (finding 2): the section's state is unknown meanwhile, so «تعديل القسم» waits.
    const editButton = page.getByRole("button", { name: "تعديل القسم" });
    await expect(editButton).toBeDisabled();
    log("while refetching: «تعديل القسم» disabled =", await editButton.isDisabled());
    release();
    await expect(editButton).toBeEnabled();
    await editButton.click();
    const edit = page.getByRole("dialog", { name: "تعديل القسم" });
    const nameField = edit.getByRole("textbox", { name: "اسم القسم" });
    const renameEnabled = await nameField.isEnabled();
    const deleteEnabled = await edit.getByRole("button", { name: "حذف القسم" }).isEnabled();
    log("after the refetch: rename enabled =", renameEnabled, "delete enabled =", deleteEnabled);
    expect(renameEnabled).toBe(false);
    expect(deleteEnabled).toBe(false);
    await screenshot(page, "race-edit-section-1440", { fullPage: false });
    if (renameEnabled) {
      await nameField.fill("الأدوات");
      await edit.getByRole("button", { name: "حفظ التغييرات" }).click();
      await page.waitForTimeout(500);
    }
    await page.waitForLoadState("networkidle");
    log("writes:", JSON.stringify(state.writes));
    log("sections now:", JSON.stringify(state.sections.map((s) => s.name)));
    log("entry's section:", JSON.stringify(state.entries.filter((e) => e.name === "سيف النار").map((e) => e.section)));
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 4. Extra visual states: phone entry close-ups, viewer in light, member, edge data, malformed ids.

const LONG_SECTION = "أسماء الأماكن والممالك القديمة في عالم الرواية كله"; // 50 chars
const edgeState = () => {
  const entries = ENTRIES.map((entry) => structuredClone(entry));
  const sections = SECTIONS.map((section) => ({ ...section }));
  sections.splice(1, 0, { id: "6a7b8c9d-0e1f-4a2b-8c3d-000000000088", name: LONG_SECTION, icon: "globe" });
  const base = structuredClone(entries[1]);
  entries.push(
    { ...base, id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000081", section: LONG_SECTION, name: "Supercalifragilisticexpialidocious-Kingdom-of-the-North", shortDescription: "اسم لاتيني طويل بلا مسافات", imageUrl: null },
    { ...base, id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000082", section: LONG_SECTION, name: ".", shortDescription: "مدخل اسمه نقطة (كما في الإنتاج)", imageUrl: null },
    { ...base, id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000083", section: LONG_SECTION, name: "مملكة الشمال البعيدة التي لا يصلها أحد إلا عبر بحر الظلمات والجبال السبعة المسحورة", shortDescription: "وصف".repeat(60), imageUrl: null, galleryImages: [{ id: "x", imageUrl: "https://pub.example/1.png", caption: "تعليق طويل ".repeat(12) }] }
  );
  return { entries, sections };
};

for (const variant of [VARIANTS[0], VARIANTS[1], VARIANTS[3]]) {
  test.describe(`extra visuals at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("entry close-ups and the viewer", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await page.goto(ENTRY);
      await expect(h1(page)).toHaveText("سيف بن الحدّاد", { timeout: 20000 });
      await settle(page);
      await screenshot(page, `r-entry-top-${variant.name}`, { fullPage: false });
      await screenshot(page, `r-entry-attributes-${variant.name}`, { locator: page.getByRole("region", { name: "السمات" }), margin: 8 });
      await screenshot(page, `r-entry-relationships-${variant.name}`, { locator: page.getByRole("list", { name: "العلاقات" }), margin: 8 });
      await page.getByRole("button", { name: "عرض الصورة 2 من 5" }).click();
      await expect(page.getByRole("dialog", { name: "صورة 2 من 5" })).toBeVisible();
      await settle(page);
      await screenshot(page, `r-viewer-${variant.name}`, { fullPage: false });
      await page.keyboard.press("Escape");
      if (variant.width < 600) {
        const small = (await smallTargets(page, { root: "main" })).filter((target) => !target.startsWith("a «الفصل الأول"));
        log(`small targets on the entry at ${variant.name}:`, JSON.stringify(small));
      }
      log(`errors at ${variant.name}:`, JSON.stringify(guard.errors));
    });

    test("edge data: a 50-letter section, a long Latin name, a '.' entry, no pictures", async ({ page, baseURL }) => {
      await prepare(page, baseURL, {}, edgeState());
      await page.goto(WIKI);
      await expect(chips(page)).toBeVisible({ timeout: 20000 });
      await chips(page).getByRole("radio", { name: LONG_SECTION }).click();
      // The section's chip is pressed; the h1 names the novel whichever section is shown (SEO S6).
      await expect(chips(page).getByRole("radio", { name: LONG_SECTION })).toHaveAttribute("aria-checked", "true");
      await expect(h1(page)).toHaveText(`موسوعة رواية ${NOVEL.title}`);
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `r-wiki-edge-${variant.name}`, { fullPage: false });
      const cardNames = await page.getByRole("list", { name: `مداخل ${LONG_SECTION}` }).getByRole("link").allInnerTexts();
      log("edge card texts:", JSON.stringify(cardNames.map((text) => text.slice(0, 40))));
      await page.goto(`${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000081`);
      await expect(h1(page)).toBeVisible({ timeout: 20000 });
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `r-entry-latin-${variant.name}`, { fullPage: false });
      await page.goto(`${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000083`);
      await expect(h1(page)).toBeVisible({ timeout: 20000 });
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `r-entry-longname-${variant.name}`, { fullPage: true });
      await page.goto(`${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000082`);
      await expect(h1(page)).toBeVisible({ timeout: 20000 });
      log("'.' entry h1:", await h1(page).innerText());
    });

    test("a member (signed in, not the author)", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      await prepare(page, baseURL);
      await page.goto(WIKI);
      await expect(chips(page)).toBeVisible({ timeout: 20000 });
      await settle(page);
      await screenshot(page, `r-wiki-member-${variant.name}`, { fullPage: false });
      expect(await page.getByRole("button", { name: /تعديل القسم|إضافة مدخل|قسم جديد/ }).count()).toBe(0);
    });

    test("the author's sheets and empty states", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { author: true });
      await prepare(page, baseURL, {}, { author: true });
      await page.goto(WIKI);
      await expect(chips(page)).toBeVisible({ timeout: 20000 });
      await settle(page);
      await screenshot(page, `r-wiki-author-${variant.name}`, { fullPage: false });
      await page.getByRole("button", { name: "إضافة مدخل" }).first().click();
      const sheet = page.getByRole("dialog", { name: /مدخل جديد/ });
      await expect(sheet).toBeVisible();
      await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
      await settle(page);
      await screenshot(page, `r-sheet-entry-error-${variant.name}`, { fullPage: false });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "قسم جديد" }).click();
      const section = page.getByRole("dialog", { name: "قسم جديد" });
      await section.getByRole("textbox", { name: "اسم القسم" }).fill("أماكن");
      await section.getByRole("button", { name: "إنشاء القسم" }).click();
      await settle(page);
      await screenshot(page, `r-sheet-section-taken-${variant.name}`, { fullPage: false });
    });
  });
}

test.describe("malformed ids and the entry's novel missing", () => {
  test.use(contextOptions(VARIANTS[0]));
  test("states", async ({ page, baseURL }) => {
    await prepare(page, baseURL);
    for (const [name, path] of [
      ["novel-not-guid", "/novel/not-a-guid/wikipedia"],
      ["entry-not-guid", `${WIKI}/not-a-guid`],
      ["entry-novel-missing", `/novel/9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b/wikipedia/${ENTRY_ID}`],
    ]) {
      await page.goto(path);
      await expect(h1(page)).toBeVisible({ timeout: 20000 });
      await settle(page);
      log(`${name}: h1 =`, await h1(page).innerText(), "| one h1:", await expectOneH1(page), "| bad links:", JSON.stringify(await badLinks(page)));
      await screenshot(page, `r-${name}-390`, { fullPage: false });
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 5. Keyboard order (C10) on both pages at 1440 and a focus-ring close-up.

test.describe("keyboard order", () => {
  test.use(contextOptions(VARIANTS[2]));
  test("tab through the wiki and an entry", async ({ page, baseURL }) => {
    await prepare(page, baseURL);
    for (const [name, path, ready] of [
      ["wiki", WIKI, () => chips(page)],
      ["entry", ENTRY, () => h1(page)],
    ]) {
      await page.goto(path);
      await expect(ready()).toBeVisible({ timeout: 20000 });
      await settle(page);
      await page.locator("body").click({ position: { x: 5, y: 300 } });
      const order = [];
      for (let index = 0; index < 32; index += 1) {
        await page.keyboard.press("Tab");
        const now = await focused(page);
        const ring = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el) return "";
          const style = getComputedStyle(el);
          return `${style.outlineStyle}/${style.outlineWidth}/${style.boxShadow === "none" ? "" : "shadow"}`;
        });
        order.push(now ? `${now.tag}${now.role ? `[${now.role}]` : ""} «${now.name.slice(0, 24)}» ${ring}` : "(body)");
        if (name === "wiki" && index === 16) await screenshot(page, "r-focus-wiki-1440", { fullPage: false });
      }
      log(`${name} tab order:\n  ${order.join("\n  ")}`);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 6. Diagnostics: what overflows; does `style` survive safeArticleHtml.

test.describe("diagnostics", () => {
  test.use(contextOptions(VARIANTS[0]));
  test("overflowing elements on an entry with an unbroken short description and role", async ({ page, baseURL }) => {
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    entries[1].shortDescription = "اقرأ القصة الكاملة هنا: https://www.sardnovels.com/novel/3f9a2-%D8%B8%D9%84-%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D8%B1-%D8%A7%D9%84%D8%A3%D8%AE%D9%8A%D8%B1/chapter/8d2e4f6a";
    entries[1].role = "بطل_ثانوي_في_الجزء_الأول_والثاني_والثالث_من_السلسلة_الطويلة";
    entries[1].articles = [{ id: "s", title: "نمط", content: `<p style="position:fixed;inset:0;z-index:9999;background:rgba(255,0,0,.3)" data-probe-style>غطاء</p><p class="bg-error text-on-error p-8" data-probe-class>صنف</p>` }];
    await prepare(page, baseURL, {}, { entries });
    await page.goto(`${WIKI}/${entries[1].id}`);
    await expect(h1(page)).toBeVisible({ timeout: 20000 });
    await settle(page);
    const wide = await page.evaluate(() => {
      return [...document.querySelectorAll("main *")]
        .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().width > 390)
        .filter((el) => !el.closest('nav[aria-label="مسار التنقل"]'))
        .slice(0, 12)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)} w=${Math.round(el.getBoundingClientRect().width)} sw=${el.scrollWidth} cw=${el.clientWidth} «${el.textContent.trim().slice(0, 20)}»`);
    });
    const metrics = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    log("overflow metrics:", JSON.stringify(metrics), "elements:", JSON.stringify(wide));
    const styleKept = await page.locator("[data-probe-style]").getAttribute("style").catch(() => null);
    const classKept = await page.locator("[data-probe-class]").getAttribute("class").catch(() => null);
    log("author style kept:", styleKept, "| author class kept:", classKept);
    await page.evaluate(() => window.scrollTo(0, 0));
    await screenshot(page, "r-entry-overflow-390", { fullPage: false });
  });
});

test.describe("no picture at 1440", () => {
  test.use(contextOptions(VARIANTS[3]));
  test("an entry with articles and no picture: the prose width", async ({ page, baseURL }) => {
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    entries[0].imageUrl = null;
    await prepare(page, baseURL, {}, { entries });
    await page.goto(ENTRY);
    await expect(h1(page)).toBeVisible({ timeout: 20000 });
    await settle(page);
    const widths = await page.evaluate(() => [...document.querySelectorAll("[data-entry-prose], main section p")].slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().width)));
    log("prose widths without a picture at 1440:", JSON.stringify(widths));
    await screenshot(page, "r-entry-no-picture-1440-light", { fullPage: false });
  });
});
