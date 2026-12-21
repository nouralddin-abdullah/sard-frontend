/* global Buffer */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  DRAFT_ENTRY_ID,
  DRAFT_NOVEL_ID,
  EMPTY_NOVEL,
  ENTRIES,
  ENTRY_ID,
  FAILING_ID,
  FOREIGN_ID,
  MISSING_NOVEL_ID,
  NOVEL,
  SECTIONS,
  THIN_ID,
  wikiApi,
  wikiState,
} from "./fixtures/wiki.js";
import { novelApi, novelState } from "./fixtures/novel-page.js";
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

// Phase 2B, the wiki (docs/design/page-inventory.md §5.0 and "Phase 2B"): /novel/:id/wikipedia and
// /novel/:id/wikipedia/:entityId. C4 screenshots in four variants (plus 768 and 1024), C5 a clean console, C7 one h1 in
// every state, C8 real links, C10 keyboard (the section chips, the sheets and the gallery trap focus and give it back),
// C11 reduced motion, C12 touch targets; guests, members and the novel's author; every state (an empty wiki, an empty
// section, a failure, a novel or an entry that doesn't exist, an entry of another novel, a thin entry, loading); and
// every write against mocks (fixtures/wiki.js records them): a section created, saved (its icon; renamed and deleted
// while empty), an entry created and refused, and the refresh after a section's write touching the wiki's queries only
// (before the redesign it refreshed every query). The head tags are checked on a build by tests/seo-meta.build.spec.js
// (golden: wiki, wiki-entry, wiki-entry-thin).

const TOKEN = "sard-auth-token";
const API_BASE = "https://api-sareed.runasp.net";
const WIKI = `/novel/${NOVEL.id}/wikipedia`;
const ENTRY = `${WIKI}/${ENTRY_ID}`;
const SECTION_NAMES = SECTIONS.map((section) => section.name);

const signIn = async (context, baseURL, { author = false } = {}) => {
  setSession({ author });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Prepares the page with the wiki fixtures (the visual harness's network guard under them); returns { guard, state }. */
const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await wikiApi(page, wikiState(overrides));
  return { guard, state };
};

const open = async (page, path, ready) => {
  await page.goto(path);
  if (ready) await expect(ready).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const shot = async (page, name) => {
  await settle(page);
  return screenshot(page, name);
};

const h1 = (page) => page.getByRole("heading", { level: 1 });
// The wiki's h1 names the novel (wikiHeading, as the SEO worker's), whichever section is shown.
const HEADING = `موسوعة رواية ${NOVEL.title}`;
const trail = (page) => page.getByRole("navigation", { name: "مسار التنقل" });
const chips = (page) => page.getByRole("radiogroup", { name: "أقسام الموسوعة" });
const cards = (page, section) => page.getByRole("list", { name: `مداخل ${section}` }).getByRole("link");
const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => decodeURI(link.getAttribute("href"))));

/**
 * Controls under 44×44 in the page (C12), leaving out the links inside the author's article text: a link in a sentence
 * is exempt (WCAG 2.5.8), and its size is the text's.
 */
const smallControls = async (page) => {
  const inline = await page
    .locator("main [data-entry-prose] a")
    .evaluateAll((links) => links.map((link) => `a «${link.textContent.trim().slice(0, 40)}»`));
  return (await smallTargets(page, { root: "main" })).filter((target) => !inline.some((link) => target.startsWith(`${link}:`)));
};

/** The structure checks every state gets (C4, C7, C8, C12). */
const expectStructure = async (page, variant, heading) => {
  await expectDocument(page, variant.theme);
  expect(await expectOneH1(page)).toBe(heading);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  await expectNoHorizontalScroll(page);
  if (variant.width < 600) expect(await smallControls(page), "touch targets under 44×44").toEqual([]);
};

/**
 * Clean (C5), but for the failures a state asks the API for (the browser logs each refused request as a console
 * error): `statuses` such as /status of (404|503)/.
 */
const expectCleanBut = (guard, statuses) => {
  expect(guard.errors.filter((error) => !statuses.test(error)), "console errors / page errors").toEqual([]);
  expect(guard.network.unmocked, "API calls without a fixture").toEqual([]);
  expect(guard.network.blocked, "requests blocked by the guard").toEqual([]);
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants: guests and the author, the full pages and every state.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`wiki at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("guest: the trail, the novel's name as the h1, the sections as chips, the entries as linked cards", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, WIKI, h1(page));
      await expect(h1(page)).toHaveText(HEADING);
      await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title]);
      expect(await hrefs(trail(page).getByRole("link"))).toEqual(["/", `/novel/${NOVEL.slug}`]);
      await expect(trail(page).locator('[aria-current="page"]')).toHaveText("موسوعة الرواية");
      await expect(page.getByText(`شخصيات عالم رواية ${NOVEL.title} وأماكنه وتفاصيله، كما كتبها مؤلفها.`)).toBeVisible();

      await expect(chips(page).getByRole("radio")).toHaveText(SECTION_NAMES);
      await expect(chips(page).getByRole("radio", { name: "شخصيات" })).toHaveAttribute("aria-checked", "true");
      await expect(cards(page, "شخصيات")).toHaveCount(7);
      const links = await hrefs(cards(page, "شخصيات"));
      for (const href of links) expect(href).toMatch(new RegExp(`^${WIKI}/1e2f3a4b-`));
      await expect(cards(page, "شخصيات").first()).toContainText("سيف بن الحدّاد");
      await expect(cards(page, "شخصيات").first()).toContainText("وريث العرش المفقود");

      // A guest gets no author actions.
      for (const name of ["إضافة مدخل", "تعديل القسم", "قسم جديد"]) await expect(page.getByRole("button", { name })).toHaveCount(0);
      await expectStructure(page, variant, HEADING);
      await shot(page, `wiki-${variant.name}`);

      // Another section: its chip is pressed and the h1 stays the novel's (a section is often «غلاف»); an empty one says so.
      await chips(page).getByRole("radio", { name: "أماكن" }).click();
      await expect(chips(page).getByRole("radio", { name: "أماكن" })).toHaveAttribute("aria-checked", "true");
      await expect(cards(page, "أماكن")).toHaveCount(3);
      await chips(page).getByRole("radio", { name: "الأشياء" }).click();
      await expect(h1(page)).toHaveText(HEADING);
      await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
      await expectStructure(page, variant, HEADING);
      await shot(page, `wiki-empty-section-${variant.name}`);
      expectClean(guard);
    });

    test("guest: an entry: header, attributes, description, articles, gallery, relationships", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, ENTRY, h1(page));
      await expect(h1(page)).toHaveText("سيف بن الحدّاد");
      await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title, "موسوعة الرواية"]);
      expect(await hrefs(trail(page).getByRole("link"))).toEqual(["/", `/novel/${NOVEL.slug}`, WIKI]);
      await expect(trail(page).locator('[aria-current="page"]')).toHaveText("سيف بن الحدّاد");

      // The picture is the page's main image.
      const picture = page.getByRole("img", { name: "سيف بن الحدّاد", exact: true });
      await expect(picture).toHaveAttribute("loading", "eager");
      await expect(picture).toHaveAttribute("fetchpriority", "high");
      await expect(page.getByText("الدور: البطل")).toBeVisible();

      // The sections, in order; the article's own h1 and h2 are stepped down under its title, so one h1 stays.
      await expect(page.locator("main h2")).toHaveText(["السمات", "نبذة", "الختم", "النشأة في القرية", "معرض الصور", "العلاقات"]);
      await expect(page.locator("main h3").first()).toHaveText("الختم الملكي");
      // Ten attributes (the one without a name is left out); a list keeps its items.
      await expect(page.locator("main dl dt")).toHaveCount(10);
      await expect(page.locator("main dl dd").filter({ hasText: "مقاومة النار" }).locator("li")).toHaveCount(3);
      await expect(page.locator("main section").filter({ hasText: "نبذة" }).locator("p")).toHaveCount(3);
      await expect(page.locator("main ul li", { hasText: "يتوهّج حين يقترب سيف" })).toBeVisible();

      // The gallery: five pictures that open larger; the relationships: four linked rows (one to a deleted entry left out).
      await expect(page.getByRole("button", { name: /^عرض الصورة \d من 5$/ })).toHaveCount(5);
      const relations = page.getByRole("list", { name: "العلاقات" }).getByRole("link");
      await expect(relations).toHaveCount(4);
      expect(await hrefs(relations)).toEqual([THIN_ID, "1e2f3a4b-5c6d-4e7f-8a9b-000000000003", "1e2f3a4b-5c6d-4e7f-8a9b-000000000004", "1e2f3a4b-5c6d-4e7f-8a9b-000000000021"].map((id) => `${WIKI}/${id}`));
      await expect(relations.first()).toContainText("تعرف سرّه");

      await expect(page.getByRole("link", { name: "تعديل المدخل" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: `العودة إلى موسوعة رواية ${NOVEL.title}` })).toHaveAttribute("href", WIKI);
      await expectStructure(page, variant, "سيف بن الحدّاد");
      await shot(page, `wiki-entry-${variant.name}`);

      // A relationship opens the other entry: a thin one (a name and a few words), which says so.
      await relations.first().click();
      await expect(h1(page)).toHaveText("الساحرة نوار");
      await expect(page.getByText("لم يُكتب عن هذا المدخل شيء بعد")).toBeVisible();
      await expectStructure(page, variant, "الساحرة نوار");
      await shot(page, `wiki-entry-thin-${variant.name}`);
      expectClean(guard);
    });

    test("the author: «إضافة مدخل», «تعديل القسم», «قسم جديد» and «تعديل المدخل»", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { author: true });
      const { guard } = await prepare(page, baseURL, {}, { author: true });
      await open(page, WIKI, page.getByRole("button", { name: "إضافة مدخل" }));
      await expect(page.getByRole("button", { name: "تعديل القسم" })).toBeVisible();
      await expect(page.getByRole("button", { name: "قسم جديد" })).toBeVisible();
      await expectStructure(page, variant, HEADING);
      await shot(page, `wiki-author-${variant.name}`);

      await open(page, ENTRY, h1(page));
      await expect(page.getByRole("link", { name: "تعديل المدخل" })).toHaveAttribute("href", `${ENTRY}/edit`);
      await expectStructure(page, variant, "سيف بن الحدّاد");
      if (!phone) await screenshot(page, `wiki-entry-author-${variant.name}`, { fullPage: false });
      expectClean(guard);
    });

    test("states: an empty wiki (guest and author), the wiki failing, a novel that doesn't exist, loading", async ({ page, context, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `/novel/${EMPTY_NOVEL.id}/wikipedia`, h1(page));
      await expect(page.getByText("لا توجد مداخل في هذه الموسوعة بعد")).toBeVisible();
      await expect(trail(page).getByRole("link")).toHaveText(["سرد", EMPTY_NOVEL.title]);
      await expectStructure(page, variant, `موسوعة رواية ${EMPTY_NOVEL.title}`);
      await shot(page, `wiki-empty-${variant.name}`);

      await open(page, `/novel/${MISSING_NOVEL_ID}/wikipedia`, h1(page));
      await expect(page.getByText("ربما حُذفت أو تغيّر رابطها، فلا موسوعة لها هنا.")).toBeVisible();
      await expect(page.locator("main").getByRole("link", { name: "الصفحة الرئيسية" })).toHaveAttribute("href", "/");
      await expectStructure(page, variant, "الرواية غير موجودة");
      await shot(page, `wiki-novel-not-found-${variant.name}`);

      state.fail.add("sections");
      await open(page, WIKI, page.getByRole("alert"));
      await expect(page.getByRole("alert")).toContainText("تعذّر تحميل الموسوعة الآن.");
      await expectStructure(page, variant, "موسوعة الرواية");
      await shot(page, `wiki-error-${variant.name}`);
      state.fail.delete("sections");
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(h1(page)).toHaveText(HEADING);

      // Loading: the skeleton where the page will be (held until checked).
      let release;
      state.hold.sections = new Promise((resolve) => {
        release = resolve;
      });
      await page.goto(WIKI);
      // The wiki's own skeleton (not the route's fallback while the page's code loads), under the shell.
      await expect(page.getByText("جارٍ تحميل الموسوعة…")).toBeAttached();
      await expect(page.locator("[data-site-header]")).toBeVisible();
      await expectNoHorizontalScroll(page);
      await screenshot(page, `wiki-loading-${variant.name}`, { fullPage: false });
      release();
      await expect(h1(page)).toHaveText(HEADING);

      // The author of an empty wiki is asked to make a section first.
      await signIn(context, baseURL, { author: true });
      state.author = true;
      state.sections = [];
      await open(page, WIKI, h1(page));
      await expect(page.getByText("ابدأ موسوعة روايتك")).toBeVisible();
      await expect(page.getByRole("button", { name: "قسم جديد" })).toBeVisible();
      await expect(page.getByRole("button", { name: "إضافة مدخل" })).toHaveCount(0);
      await expectStructure(page, variant, HEADING);
      await shot(page, `wiki-empty-author-${variant.name}`);
      expectCleanBut(guard, /status of (404|503)/);
    });

    test("entry states: missing, of another novel, failing, its novel missing, loading", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000999`, h1(page));
      await expect(page.getByText("ربما حذفه مؤلف الرواية أو تغيّر رابطه.")).toBeVisible();
      await expect(page.getByRole("link", { name: "العودة إلى موسوعة الرواية" })).toHaveAttribute("href", WIKI);
      await expectStructure(page, variant, "المدخل غير موجود");
      await shot(page, `wiki-entry-missing-${variant.name}`);

      // Not an id at all (the API's 400), and an entry of another novel: the same.
      await open(page, `${WIKI}/abc`, h1(page));
      await expect(h1(page)).toHaveText("المدخل غير موجود");
      await open(page, `${WIKI}/${FOREIGN_ID}`, h1(page));
      await expect(h1(page)).toHaveText("المدخل غير موجود");

      await open(page, `${WIKI}/${FAILING_ID}`, page.getByRole("alert"));
      await expect(page.getByRole("alert")).toContainText("حدث خطأ في الخادم.");
      await expectStructure(page, variant, "تعذّر تحميل المدخل");
      await shot(page, `wiki-entry-error-${variant.name}`);

      // An entry of a novel the API says the reader may not see (someone else's draft): «الرواية غير موجودة». An entry
      // asked for under an unknown novel's address is another novel's entry: «المدخل غير موجود».
      await open(page, `/novel/${DRAFT_NOVEL_ID}/wikipedia/${DRAFT_ENTRY_ID}`, h1(page));
      await expect(h1(page)).toHaveText("الرواية غير موجودة");
      await open(page, `/novel/${MISSING_NOVEL_ID}/wikipedia/${ENTRY_ID}`, h1(page));
      await expect(h1(page)).toHaveText("المدخل غير موجود");

      let release;
      state.hold.entry = new Promise((resolve) => {
        release = resolve;
      });
      await page.goto(ENTRY);
      await expect(page.getByText("جارٍ تحميل المدخل…")).toBeAttached();
      await expect(page.locator("[data-site-header]")).toBeVisible();
      await expectNoHorizontalScroll(page);
      await screenshot(page, `wiki-entry-loading-${variant.name}`, { fullPage: false });
      release();
      await expect(h1(page)).toHaveText("سيف بن الحدّاد");
      expectCleanBut(guard, /status of (400|404|503)/);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Who sees what: a signed-in member who didn't write the novel gets a reader's page.

test.describe("a member who didn't write the novel", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("sees the wiki and the entry without the author's actions", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, WIKI, cards(page, "شخصيات").first());
    await expect(page.locator("[data-site-header]").getByRole("button", { name: /^قائمة الحساب/ })).toBeVisible();
    for (const name of ["إضافة مدخل", "تعديل القسم", "قسم جديد"]) await expect(page.getByRole("button", { name })).toHaveCount(0);
    await open(page, ENTRY, h1(page));
    await expect(page.getByRole("link", { name: "تعديل المدخل" })).toHaveCount(0);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The author's writes (against mocks) and the sheets by keyboard (C10).

for (const variant of [VARIANTS[2], VARIANTS[1]]) {
  test.describe(`the author's sheets at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("a new section: the sheet keeps focus and gives it back; created, chosen, and only the wiki refreshed", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { author: true });
      const { guard, state } = await prepare(page, baseURL, {}, { author: true });
      await open(page, WIKI, page.getByRole("button", { name: "قسم جديد" }));
      const trigger = page.getByRole("button", { name: "قسم جديد" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: "قسم جديد" });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("textbox", { name: "اسم القسم" })).toBeFocused();
      for (let index = 0; index < 16; index += 1) {
        await page.keyboard.press("Tab");
        expect((await focused(page)).inDialog, "focus stays in the sheet").toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();

      // An empty name, and a name the wiki already has, are said in the sheet.
      await trigger.click();
      await sheet.getByRole("button", { name: "إنشاء القسم" }).click();
      await expect(sheet.getByText("اكتب اسم القسم")).toBeVisible();
      await sheet.getByRole("textbox", { name: "اسم القسم" }).fill("أماكن");
      await sheet.getByRole("button", { name: "إنشاء القسم" }).click();
      await expect(sheet.getByText("في الموسوعة قسم بهذا الاسم")).toBeVisible();
      // The same name as a reader reads it: without the hamza, with tashkeel, or with tatweel.
      for (const same of ["اماكن", "أمَاكِن", "أمـاكن"]) {
        await sheet.getByRole("textbox", { name: "اسم القسم" }).fill(same);
        await sheet.getByRole("button", { name: "إنشاء القسم" }).click();
        await expect(sheet.getByText("في الموسوعة قسم بهذا الاسم")).toBeVisible();
      }
      expect(state.writes).toEqual([]);

      // The icons are a radio group (the arrows move, in RTL the left arrow to the next).
      await sheet.getByRole("textbox", { name: "اسم القسم" }).fill("  تعويذات ");
      const icons = sheet.getByRole("radiogroup", { name: "أيقونة القسم" });
      await expect(icons.getByRole("radio")).toHaveCount(8);
      await icons.getByRole("radio", { name: "سحر" }).click();
      await expect(icons.getByRole("radio", { name: "سحر" })).toHaveAttribute("aria-checked", "true");
      await settle(page);
      await screenshot(page, `wiki-sheet-section-${variant.name}`, { fullPage: false });

      const before = state.requests.length;
      await sheet.getByRole("button", { name: "إنشاء القسم" }).click();
      await expect(sheet).toBeHidden();
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: "أُنشئ القسم" })).toBeVisible();
      expect(state.writes).toEqual([
        `POST /api/novels/${NOVEL.id}/entities ${JSON.stringify({ Name: "_section_تعويذات", Section: "تعويذات", Icon: "sparkles" })}`,
      ]);
      // The new section is shown (its chip pressed; the h1 stays the novel's), empty, with «إضافة مدخل».
      await expect(h1(page)).toHaveText(HEADING);
      await expect(chips(page).getByRole("radio", { name: "تعويذات" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
      // Only the wiki's own requests followed the write (before the redesign, every query on the page was refetched).
      await page.waitForLoadState("networkidle");
      const after = state.requests.slice(before);
      expect(after.length).toBeGreaterThan(0);
      for (const request of after) expect(request).toMatch(new RegExp(`^/api/novels/${NOVEL.id}/entities`));
      expect(guard.network.unmocked).toEqual([]);
      expectClean(guard);
    });

    test("a new entry: the name is required, a refusal keeps the form, then it is created with its picture", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { author: true });
      const { guard, state } = await prepare(page, baseURL, {}, { author: true });
      state.refuse.add("createEntry");
      await open(page, WIKI, page.getByRole("button", { name: "إضافة مدخل" }));
      const trigger = page.getByRole("button", { name: "إضافة مدخل" });
      await trigger.click();
      const sheet = page.getByRole("dialog", { name: "مدخل جديد في «شخصيات»" });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("textbox", { name: "الاسم" })).toBeFocused();
      await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
      await expect(sheet.getByText("اكتب اسم المدخل")).toBeVisible();

      await sheet.getByRole("textbox", { name: "الاسم" }).fill("زهرة الرمال");
      await sheet.getByRole("textbox", { name: "الدور (اختياري)" }).fill("ساحرة");
      await sheet.getByRole("textbox", { name: "وصف مختصر (اختياري)" }).fill("ابنة نوار، تقرأ الرمل كما يُقرأ الكتاب.");
      // A picture that isn't JPEG, PNG or WebP is refused before anything is sent; a PNG shows its preview.
      const fileInput = sheet.locator('input[type="file"]');
      await fileInput.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("نص") });
      await expect(sheet.getByRole("alert")).toHaveText("الصورة يجب أن تكون بصيغة JPEG أو PNG أو WebP.");
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64"
      );
      await fileInput.setInputFiles({ name: "zahra.png", mimeType: "image/png", buffer: png });
      await expect(sheet.getByRole("img", { name: "معاينة الصورة" })).toBeVisible();
      await expect(sheet.getByRole("button", { name: "تغيير الصورة" })).toBeVisible();
      await settle(page);
      await screenshot(page, `wiki-sheet-entry-${variant.name}`, { fullPage: false });

      // The connection drops: our words, not the browser's ("Failed to fetch").
      await page.route(
        `${API_BASE}/api/novels/${NOVEL.id}/entities`,
        (route) => (route.request().method() === "POST" ? route.abort("failed") : route.fallback()),
        { times: 1 }
      );
      await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
      await expect(sheet.getByRole("alert")).toHaveText("تعذّر إضافة المدخل");

      // The API refuses: its own message, in the sheet; what she typed stays.
      await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
      await expect(sheet.getByRole("alert")).toHaveText("إضافة المداخل إلى الموسوعة متاحة لكاتب الرواية فقط");
      await expect(sheet.getByRole("textbox", { name: "الاسم" })).toHaveValue("زهرة الرمال");
      // A backdrop click doesn't close a filled form.
      await page.mouse.click(5, 5);
      await expect(sheet).toBeVisible();

      state.refuse.delete("createEntry");
      await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: "أُضيف المدخل إلى الموسوعة" })).toBeVisible();
      expect(state.writes).toHaveLength(2);
      for (const write of state.writes) {
        expect(write).toContain(`POST /api/novels/${NOVEL.id}/entities `);
        const fields = JSON.parse(write.slice(write.indexOf("{")));
        expect(fields).toEqual({
          Name: "زهرة الرمال",
          Section: "شخصيات",
          Role: "ساحرة",
          ShortDescription: "ابنة نوار، تقرأ الرمل كما يُقرأ الكتاب.",
          ImageFile: "(file)",
        });
      }
      await expect(cards(page, "شخصيات")).toHaveCount(8);
      await expect(cards(page, "شخصيات").last()).toContainText("زهرة الرمال");
      expectCleanBut(guard, /status of 400|net::ERR_FAILED/);
    });

    test("a section's edits: the icon alone while it has entries; renamed and deleted once empty; without its placeholder, the icon and the reason", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, { author: true });
      const { guard, state } = await prepare(page, baseURL, {}, { author: true });
      await open(page, WIKI, page.getByRole("button", { name: "تعديل القسم" }));

      // «شخصيات» has entries: its name and delete are locked, with the reason; the icon may change.
      await page.getByRole("button", { name: "تعديل القسم" }).click();
      let sheet = page.getByRole("dialog", { name: "تعديل القسم" });
      await expect(sheet.getByRole("textbox", { name: "اسم القسم" })).toBeDisabled();
      await expect(sheet.getByText("يتغيّر اسم القسم حين يخلو من المداخل.")).toBeVisible();
      await expect(sheet.getByRole("button", { name: "حذف القسم" })).toBeDisabled();
      await expect(sheet.getByText("يُحذف القسم حين يخلو من المداخل.")).toBeVisible();
      await expect(sheet.getByRole("button", { name: "حفظ التغييرات" })).toBeDisabled();
      await sheet.getByRole("radio", { name: "فصائل" }).click();
      await settle(page);
      await screenshot(page, `wiki-sheet-edit-section-${variant.name}`, { fullPage: false });
      await sheet.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(sheet).toBeHidden();
      // The icon alone: the API applies only the fields sent, so the name can't move.
      expect(state.writes).toEqual([`PATCH /api/novels/${NOVEL.id}/entities/${SECTIONS[0].id} ${JSON.stringify({ Icon: "flag" })}`]);
      await expect(h1(page)).toHaveText(HEADING);

      // «فصيل الظل» has no placeholder row (its id is an entry's): the sheet says why its name and delete are locked,
      // and the icon still changes (sent alone, it changes that first entry's icon only).
      await chips(page).getByRole("radio", { name: "فصيل الظل" }).click();
      await expect(cards(page, "فصيل الظل")).toHaveCount(1);
      await page.getByRole("button", { name: "تعديل القسم" }).click();
      sheet = page.getByRole("dialog", { name: "تعديل القسم" });
      await expect(sheet.getByText("نشأ هذا القسم من مدخل نُقل إليه، فلا يتغيّر اسمه ولا يُحذف من هنا. تتغيّر أيقونته فقط.")).toBeVisible();
      await expect(sheet.getByRole("textbox", { name: "اسم القسم" })).toBeDisabled();
      await expect(sheet.getByRole("button", { name: "حذف القسم" })).toBeDisabled();
      await settle(page);
      await screenshot(page, `wiki-sheet-no-placeholder-${variant.name}`, { fullPage: false });
      await sheet.getByRole("radio", { name: "سحر" }).click();
      await sheet.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(sheet).toBeHidden();
      expect(state.writes[1]).toBe(`PATCH /api/novels/${NOVEL.id}/entities/${SECTIONS[3].id} ${JSON.stringify({ Icon: "sparkles" })}`);
      await expect(cards(page, "فصيل الظل").first()).toContainText("رسول الظل");

      // «الأشياء» is empty: renamed, then deleted after a confirmation.
      await chips(page).getByRole("radio", { name: "الأشياء" }).click();
      await page.getByRole("button", { name: "تعديل القسم" }).click();
      sheet = page.getByRole("dialog", { name: "تعديل القسم" });
      await sheet.getByRole("textbox", { name: "اسم القسم" }).fill("الأدوات");
      await sheet.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(sheet).toBeHidden();
      await expect(chips(page).getByRole("radio", { name: "الأدوات" })).toHaveAttribute("aria-checked", "true");
      // Asked again first (the section's first entry), then only the name: Section and the placeholder's Name.
      expect(state.writes[2]).toBe(
        `PATCH /api/novels/${NOVEL.id}/entities/${SECTIONS[2].id} ${JSON.stringify({ Section: "الأدوات", Name: "_section_الأدوات" })}`
      );
      expect(state.requests).toContain(`/api/novels/${NOVEL.id}/entities?pageNumber=1&pageSize=1&section=${encodeURIComponent("الأشياء").replace(/%20/g, "+")}`);

      await page.getByRole("button", { name: "تعديل القسم" }).click();
      await sheet.getByRole("button", { name: "حذف القسم" }).click();
      const confirm = page.getByRole("alertdialog", { name: "حذف القسم؟" });
      await expect(confirm).toContainText("سيُحذف قسم «الأدوات» من الموسوعة.");
      await expect(confirm.getByRole("button", { name: "إلغاء" })).toBeFocused();
      await settle(page);
      await screenshot(page, `wiki-confirm-delete-section-${variant.name}`, { fullPage: false });
      await confirm.getByRole("button", { name: "حذف القسم" }).click();
      await expect(confirm).toBeHidden();
      await expect(sheet).toBeHidden();
      expect(state.writes[3]).toBe(`DELETE /api/novels/${NOVEL.id}/entities/${SECTIONS[2].id}`);
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: "حُذف القسم" })).toBeVisible();
      await expect(h1(page)).toHaveText(HEADING);
      await expect(chips(page).getByRole("radio")).toHaveText(["شخصيات", "أماكن", "فصيل الظل", "سكان المدينة"]);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The gallery (C10): larger by click or keyboard, arrows the way the row reads, focus kept and given back.

for (const variant of [VARIANTS[2], VARIANTS[0]]) {
  test.describe(`the gallery at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("opens a picture larger, moves with the arrows and the buttons, keeps focus, gives it back", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, ENTRY, h1(page));
      const first = page.getByRole("button", { name: "عرض الصورة 1 من 5" });
      await first.focus();
      await page.keyboard.press("Enter");
      const viewer = page.getByRole("dialog", { name: "صورة 1 من 5" });
      await expect(viewer).toBeVisible();
      await expect(viewer.getByRole("img", { name: "سيف في ورشة الحدّاد" })).toBeVisible();
      await expect(viewer).toContainText("سيف في ورشة الحدّاد");
      await settle(page);
      await screenshot(page, `wiki-gallery-${variant.name}`, { fullPage: false });

      // In RTL the left arrow goes to the next picture, the right arrow back; they wrap around.
      await page.keyboard.press("ArrowLeft");
      await expect(page.getByRole("dialog", { name: "صورة 2 من 5" })).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("dialog", { name: "صورة 5 من 5" })).toBeVisible();
      // A picture without a caption is named after the entry.
      await expect(page.getByRole("dialog").getByRole("img", { name: "سيف بن الحدّاد - صورة 5" })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "التالية" }).click();
      await expect(page.getByRole("dialog", { name: "صورة 1 من 5" })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "السابقة" }).click();
      await expect(page.getByRole("dialog", { name: "صورة 5 من 5" })).toBeVisible();

      for (let index = 0; index < 8; index += 1) {
        await page.keyboard.press("Tab");
        expect((await focused(page)).inDialog, "focus stays in the viewer").toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(first).toBeFocused();

      // A click opens the one clicked; × closes and gives focus back to it.
      const third = page.getByRole("button", { name: "عرض الصورة 3 من 5" });
      await third.click();
      await expect(page.getByRole("dialog", { name: "صورة 3 من 5" })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "إغلاق" }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(third).toBeFocused();
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The section chips by keyboard, «عرض المزيد» past 50 entries, reduced motion (C11), and the 768 / 1024 spot checks.

test.describe("keyboard, more entries and reduced motion", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the section chips are one tab stop; the arrows choose (in RTL the left arrow the next)", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, WIKI, cards(page, "شخصيات").first());
    await chips(page).getByRole("radio", { name: "شخصيات" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(chips(page).getByRole("radio", { name: "أماكن" })).toBeFocused();
    await expect(chips(page).getByRole("radio", { name: "أماكن" })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("End");
    await expect(chips(page).getByRole("radio", { name: "سكان المدينة" })).toHaveAttribute("aria-checked", "true");
    await expect(cards(page, "سكان المدينة").first()).toBeVisible();
    await page.keyboard.press("Tab");
    expect((await focused(page)).name).toContain("ساكن 1");
    expectClean(guard);
  });

  test("a section of 56 entries: 50 first, then «عرض المزيد» brings the rest", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, WIKI, cards(page, "شخصيات").first());
    await chips(page).getByRole("radio", { name: "سكان المدينة" }).click();
    await expect(cards(page, "سكان المدينة")).toHaveCount(50);
    const more = page.getByRole("button", { name: "عرض المزيد" });
    await more.scrollIntoViewIfNeeded();
    await expect(cards(page, "سكان المدينة")).toHaveCount(56);
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: "تم تحميل 6 نتائج" })).toBeAttached();
    expect(state.requests.filter((request) => request.includes("section=")).map((request) => new URL(request, API_BASE).searchParams.get("pageNumber"))).toContain("2");
    await expect(more).toHaveCount(0);
    expectClean(guard);
  });

  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test(`reduced motion at ${variant.name}: no shimmer, the sheets and the viewer don't slide`, async ({ browser, baseURL }) => {
      const context = await browser.newContext(contextOptions(variant));
      const page = await context.newPage();
      await signIn(context, baseURL, { author: true });
      const { guard, state } = await prepare(page, baseURL, { reducedMotion: "reduce" }, { author: true });
      const longest = () =>
        page.evaluate(() =>
          Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
        );
      let release;
      state.hold.sections = new Promise((resolve) => {
        release = resolve;
      });
      await page.goto(WIKI);
      await expect(page.getByText("جارٍ تحميل الموسوعة…")).toBeAttached();
      const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
      await expect(skeleton).toBeVisible();
      expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
      release();
      await page.getByRole("button", { name: "إضافة مدخل" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
      await page.keyboard.press("Escape");
      await open(page, ENTRY, h1(page));
      await page.getByRole("button", { name: "عرض الصورة 2 من 5" }).click();
      await expect(page.getByRole("dialog", { name: "صورة 2 من 5" })).toBeVisible();
      expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
      expectClean(guard);
      await context.close();
    });
  }
});

for (const width of [768, 1024]) {
  test.describe(`spot check at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: width === 768 ? "dark" : "light" }));

    test("the wiki and an entry: one h1, real links, no sideways scroll", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, WIKI, cards(page, "شخصيات").first());
      await expectNoHorizontalScroll(page);
      expect(await expectOneH1(page)).toBe(HEADING);
      expect(await badLinks(page)).toEqual([]);
      await shot(page, `wiki-${width}`);
      await open(page, ENTRY, h1(page));
      await expectNoHorizontalScroll(page);
      expect(await expectOneH1(page)).toBe("سيف بن الحدّاد");
      expect(await badLinks(page)).toEqual([]);
      await shot(page, `wiki-entry-${width}`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The novel's name for the trail, from the API's answer (backend #98), from a novel the app already holds, or none; and
// never GET /api/novel/by-id (or /api/novel/{slug}) from the wiki pages: those count a novel view, which feeds rankings
// and contest standings.

/** Every request for a novel itself (the ones that count a view) the page makes from now on. */
const novelRequests = (page) => {
  const seen = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    if (url.host === "api-sareed.runasp.net" && (/^\/api\/novel\/by-id\//.test(path) || /^\/api\/novel\/[^/]+$/.test(path))) seen.push(path);
  });
  return seen;
};

test.describe("the novel's name for the trail, never by a request of its own", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("(a) from the API's answer: the sections and the entry name it; null says the novel isn't there", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    const counted = novelRequests(page);
    await open(page, WIKI, cards(page, "شخصيات").first());
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title]);
    await expect(page.getByText(`شخصيات عالم رواية ${NOVEL.title} وأماكنه وتفاصيله، كما كتبها مؤلفها.`)).toBeVisible();
    await cards(page, "شخصيات").first().click();
    await expect(h1(page)).toHaveText("سيف بن الحدّاد");
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title, "موسوعة الرواية"]);
    await page.goto(ENTRY);
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title, "موسوعة الرواية"]);
    // `novel: null`: someone else's draft (its wiki has a section) and an unknown novel.
    await open(page, `/novel/${DRAFT_NOVEL_ID}/wikipedia`, h1(page));
    await expect(h1(page)).toHaveText("الرواية غير موجودة");
    await open(page, `/novel/${DRAFT_NOVEL_ID}/wikipedia/${DRAFT_ENTRY_ID}`, h1(page));
    await expect(h1(page)).toHaveText("الرواية غير موجودة");
    expect(counted, "requests that count a novel view").toEqual([]);
    expectClean(guard);
  });

  test("(b) from the novel page's cache, with an API that doesn't send `novel`: no request for it", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await novelApi(page, novelState());
    const state = await wikiApi(page, wikiState({ novelField: false }));
    const counted = novelRequests(page);
    await page.goto(`/novel/${NOVEL.slug}`);
    await expect(h1(page)).toHaveText(NOVEL.title);
    await page.waitForLoadState("networkidle");
    expect(counted, "the novel page's own request").toEqual([`/api/novel/${NOVEL.slug}`]);
    // The novel page's wiki tab: its cards shade the picture on hover, as the wiki's grid does (no underline).
    await page.getByRole("tab", { name: /الموسوعة/ }).click();
    const tabCard = page.getByRole("tabpanel").getByRole("link").first();
    await tabCard.hover();
    await expect(tabCard.locator("span.bg-on-surface")).toHaveCSS("opacity", "0.08");
    await expect(tabCard.locator(".text-title-sm")).toHaveCSS("text-decoration-line", "none");
    // In the app to the wiki and an entry: the novel's name from the cache.
    await page.getByRole("link", { name: /عرض الموسوعة كاملة/ }).click();
    await expect(h1(page)).toHaveText(HEADING);
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title]);
    const card = cards(page, "شخصيات").first();
    await card.hover();
    await expect(card.locator("span.bg-on-surface")).toHaveCSS("opacity", "0.08");
    await expect(card.locator(".text-title-sm")).toHaveCSS("text-decoration-line", "none");
    await card.click();
    await expect(h1(page)).toHaveText("سيف بن الحدّاد");
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", NOVEL.title, "موسوعة الرواية"]);
    await page.waitForLoadState("networkidle");
    expect(counted, "no request for the novel after the novel page's own").toEqual([`/api/novel/${NOVEL.slug}`]);
    expect(state.requests.filter((request) => request.startsWith("/api/novel/by-id/"))).toEqual([]);
    expectClean(guard);
  });

  test("(c) none: an API without `novel` and no novel in the app: the trail skips it; an unknown novel's wiki is empty, as before", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL, {}, { novelField: false });
    const counted = novelRequests(page);
    await open(page, WIKI, cards(page, "شخصيات").first());
    await expect(trail(page).getByRole("link")).toHaveText(["سرد"]);
    await expect(trail(page).locator('[aria-current="page"]')).toHaveText("موسوعة الرواية");
    await expect(page.getByText("شخصيات عالم الرواية وأماكنه وتفاصيله، كما كتبها مؤلفها.")).toBeVisible();
    await page.goto(ENTRY);
    await expect(h1(page)).toHaveText("سيف بن الحدّاد");
    await expect(trail(page).getByRole("link")).toHaveText(["سرد", "موسوعة الرواية"]);
    await expect(page.getByRole("link", { name: "العودة إلى موسوعة الرواية" })).toHaveAttribute("href", WIKI);
    await screenshot(page, "wiki-entry-no-novel-1440", { fullPage: false });
    // Without the field nothing says a novel is missing: an unknown or draft novel's wiki shows what the API gives.
    await open(page, `/novel/${MISSING_NOVEL_ID}/wikipedia`, h1(page));
    await expect(h1(page)).toHaveText("موسوعة الرواية");
    await expect(page.getByText("لا توجد مداخل في هذه الموسوعة بعد")).toBeVisible();
    await open(page, `/novel/${DRAFT_NOVEL_ID}/wikipedia`, h1(page));
    await expect(h1(page)).toHaveText("موسوعة الرواية");
    await expect(chips(page).getByRole("radio", { name: "مسودة" })).toHaveAttribute("aria-checked", "true");
    expect(counted, "requests that count a novel view").toEqual([]);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The section guard: a stale "empty" never allows a rename or a delete.

test.describe("the section guard", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("while the section's entries refresh after its first entry, «تعديل القسم» waits; then the name is locked", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: true });
    const { guard, state } = await prepare(page, baseURL, {}, { author: true });
    await open(page, WIKI, chips(page));
    await chips(page).getByRole("radio", { name: "الأشياء" }).click();
    await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
    let release;
    state.hold.entries = new Promise((resolve) => {
      release = resolve;
    });
    await page.getByRole("button", { name: "إضافة مدخل" }).first().click();
    const sheet = page.getByRole("dialog", { name: "مدخل جديد في «الأشياء»" });
    await sheet.getByRole("textbox", { name: "الاسم" }).fill("سيف النار");
    await sheet.getByRole("button", { name: "إضافة المدخل" }).click();
    await expect(sheet).toBeHidden();
    // The refresh is still on its way: the section's state is unknown, so the button waits.
    const edit = page.getByRole("button", { name: "تعديل القسم" });
    await expect(edit).toBeDisabled();
    await expect(edit).toHaveAttribute("aria-busy", "true");
    await screenshot(page, "wiki-edit-section-waiting-1440", { fullPage: false });
    state.hold.entries = null;
    release();
    await expect(edit).toBeEnabled();
    await edit.click();
    const editSheet = page.getByRole("dialog", { name: "تعديل القسم" });
    await expect(editSheet.getByRole("textbox", { name: "اسم القسم" })).toBeDisabled();
    await expect(editSheet.getByRole("button", { name: "حذف القسم" })).toBeDisabled();
    expect(state.writes.filter((write) => !write.startsWith("POST"))).toEqual([]);
    expectClean(guard);
  });

  test("an entry added meanwhile (another tab): asked again before writing, the rename and the delete are refused", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: true });
    const { guard, state } = await prepare(page, baseURL, {}, { author: true });
    await open(page, WIKI, chips(page));
    await chips(page).getByRole("radio", { name: "الأشياء" }).click();
    await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
    await page.getByRole("button", { name: "تعديل القسم" }).click();
    const sheet = page.getByRole("dialog", { name: "تعديل القسم" });
    const nameField = sheet.getByRole("textbox", { name: "اسم القسم" });
    await expect(nameField).toBeEnabled();
    // Another tab adds an entry to the section; this page doesn't know.
    state.entries.push({ ...structuredClone(ENTRIES[1]), id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000700", section: "الأشياء", name: "خنجر الصمت" });
    await nameField.fill("الأدوات");
    await sheet.getByRole("button", { name: "حفظ التغييرات" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("أُضيفت إلى هذا القسم مداخل منذ فتحت النافذة، فلا يتغيّر اسمه ولا يُحذف الآن.");
    await expect(nameField).toBeDisabled();
    await expect(nameField).toHaveValue("الأشياء");
    await expect(sheet.getByRole("button", { name: "حذف القسم" })).toBeDisabled();
    await screenshot(page, "wiki-edit-section-refused-1440", { fullPage: false });
    expect(state.writes).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(cards(page, "الأشياء")).toHaveCount(1);

    // The same for a delete confirmed after an entry came in.
    state.entries = state.entries.filter((entry) => entry.section !== "الأشياء");
    await page.reload();
    await chips(page).getByRole("radio", { name: "الأشياء" }).click();
    await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
    await page.getByRole("button", { name: "تعديل القسم" }).click();
    await sheet.getByRole("button", { name: "حذف القسم" }).click();
    state.entries.push({ ...structuredClone(ENTRIES[1]), id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000701", section: "الأشياء", name: "درع الرمل" });
    await page.getByRole("alertdialog", { name: "حذف القسم؟" }).getByRole("button", { name: "حذف القسم" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("أُضيفت إلى هذا القسم مداخل منذ فتحت النافذة، فلا يتغيّر اسمه ولا يُحذف الآن.");
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Unbroken text, the text column without a picture, the headings of untitled articles, and the author's chip row.

const LATIN = "Supercalifragilisticexpialidocious-Kingdom-of-the-North";
const URL_TEXT = "اقرأ القصة كاملة هنا: https://www.sardnovels.com/novel/3f9a2-%D8%B8%D9%84-%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D8%B1/chapter/8d2e4f6a-1b3c-4d5e-8f90-000000000001";
const edgeEntries = () => {
  const entries = ENTRIES.map((entry) => structuredClone(entry));
  const base = structuredClone(entries[1]);
  entries.push(
    { ...base, id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000081", section: "أماكن", name: LATIN, shortDescription: URL_TEXT, imageUrl: null },
    { ...base, id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000082", section: "أماكن", name: ".", shortDescription: "مدخل اسمه نقطة", imageUrl: null },
    {
      ...base,
      id: "1e2f3a4b-5c6d-4e7f-8a9b-000000000083",
      section: "أماكن",
      name: "بوابة_المدينة_البيضاء_الشمالية_القديمة_المهجورة",
      role: "مكان_مقدّس_في_الجزء_الأول_والثاني_والثالث_من_السلسلة_الطويلة",
      shortDescription: URL_TEXT,
      attributes: { "الرابط_الرسمي_للخريطة_الكاملة": URL_TEXT },
      galleryImages: [{ id: "x", imageUrl: "https://images.test/x.png", caption: "تعليق_طويل_بلا_مسافات_".repeat(6) }],
    }
  );
  return entries;
};

for (const variant of [VARIANTS[1], VARIANTS[3]]) {
  test.describe(`unbroken text at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("long Latin names, addresses and underscored words break; «.» reads «مدخل بلا اسم»", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, {}, { entries: edgeEntries() });
      await open(page, WIKI, chips(page));
      await chips(page).getByRole("radio", { name: "أماكن" }).click();
      await expect(cards(page, "أماكن")).toHaveCount(6);
      await expectNoHorizontalScroll(page);
      const latin = cards(page, "أماكن").filter({ hasText: "Kingdom" });
      // The whole name is there, from its first letter (nothing pushed out of the card's start).
      expect(await latin.locator(".text-title-sm").innerText()).toBe(LATIN);
      const box = await latin.boundingBox();
      const nameBox = await latin.locator(".text-title-sm").boundingBox();
      expect(nameBox.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(nameBox.x + nameBox.width).toBeLessThanOrEqual(box.x + box.width + 1);
      await expect(cards(page, "أماكن").filter({ hasText: "مدخل اسمه نقطة" }).locator(".text-title-sm")).toHaveText("مدخل بلا اسم");
      await shot(page, `wiki-unbroken-${variant.name}`);

      await open(page, `${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000083`, h1(page));
      await expectNoHorizontalScroll(page);
      await page.getByRole("button", { name: "عرض الصورة 1 من 1" }).click();
      await expect(page.getByRole("dialog", { name: "صورة 1 من 1" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.keyboard.press("Escape");
      await shot(page, `wiki-entry-unbroken-${variant.name}`);
      await open(page, `${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000081`, h1(page));
      await expectNoHorizontalScroll(page);
      expectClean(guard);
    });
  });
}

test.describe("the text column at 1440", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("without a picture, the header, attributes and articles stay within max-w-text (720)", async ({ page, baseURL }) => {
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    entries[0].imageUrl = null;
    const { guard } = await prepare(page, baseURL, {}, { entries });
    await open(page, ENTRY, h1(page));
    for (const locator of [page.getByRole("region", { name: "السمات" }), page.locator("[data-entry-prose]").first(), page.locator("main header").first()]) {
      expect((await locator.boundingBox()).width).toBeLessThanOrEqual(720);
    }
    await shot(page, "wiki-entry-no-picture-1440-light");
    expectClean(guard);
  });

  test("an untitled article's headings start at h2, not under the article before it", async ({ page, baseURL }) => {
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    entries[0].articles = [
      { id: "a1", title: "الختم", content: "<h1>الختم الملكي</h1><p>نص.</p><h3>تفصيل</h3><p>نص.</p>" },
      { id: "a2", title: "", content: "<h1>بلا عنوان</h1><p>نص مقالة بلا عنوان.</p><h2>فرع</h2><h3>فرع الفرع</h3><p>نص.</p>" },
    ];
    entries[0].galleryImages = [];
    entries[0].relationships = [];
    const { guard } = await prepare(page, baseURL, {}, { entries });
    await open(page, ENTRY, h1(page));
    const outline = await page.evaluate(() =>
      [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map((h) => `${h.tagName}:${h.textContent.trim()}`)
    );
    expect(outline).toEqual([
      "H1:سيف بن الحدّاد",
      "H2:السمات",
      "H2:نبذة",
      "H2:الختم",
      "H3:الختم الملكي",
      "H4:تفصيل",
      "H2:بلا عنوان",
      "H2:فرع",
      "H3:فرع الفرع",
    ]);
    expectClean(guard);
  });
});

test.describe("the author's actions at 390", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("«قسم جديد» sits with the other actions; the section chips keep the row's whole width", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: true });
    const { guard } = await prepare(page, baseURL, {}, { author: true });
    await open(page, WIKI, page.getByRole("button", { name: "قسم جديد" }));
    const actions = page.locator("main header").first();
    for (const name of ["إضافة مدخل", "تعديل القسم", "قسم جديد"]) await expect(actions.getByRole("button", { name })).toBeVisible();
    const row = await chips(page).boundingBox();
    expect(row.width).toBeGreaterThanOrEqual(350);
    expect(await smallControls(page)).toEqual([]);
    await expectNoHorizontalScroll(page);
    await screenshot(page, "wiki-author-actions-390", { fullPage: false });
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The article sanitiser in the browser (src/utils/safe-html.js safeArticleHtml): no author style, id or borrowed class.

test.describe("the article sanitiser", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("overlay and clobbering attempts lose their style, id and classes; the editor's font class stays", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/");
    const results = await page.evaluate(async () => {
      const { safeArticleHtml } = await import("/src/utils/safe-html.js");
      const clean = (html) => safeArticleHtml(html);
      return {
        style: clean('<p style="position:fixed;inset:0;z-index:9999;background:red">غطاء</p>'),
        classes: clean('<p class="fixed inset-0 z-50 bg-error text-on-error p-8">صنف</p>'),
        sheet: clean('<div class="sard-sheet" open>نافذة</div>'),
        id: clean('<p id="main">معرّف</p><form id="x" name="y"><input name="z"></form>'),
        styleTag: clean("<style>body{display:none}</style><p>نص</p>"),
        link: clean('<a href="https://evil.test" style="position:fixed;inset:0" class="fixed inset-0">رابط</a>'),
        font: clean('<p>عادي <span class="noto-sans-arabic-extrabold fixed">كبير</span> <span class="noto-sans-arabic-regular">ص</span></p>'),
        script: clean('<p>أ</p><script>window.__x=1</script><img src=x onerror="window.__x=2">'),
      };
    });
    expect(results.style).toBe("<p>غطاء</p>");
    expect(results.classes).toBe("<p>صنف</p>");
    expect(results.sheet).not.toContain("sard-sheet");
    expect(results.id).not.toMatch(/\sid=/);
    expect(results.styleTag).toBe("<p>نص</p>");
    expect(results.link).toBe('<a href="https://evil.test">رابط</a>');
    expect(results.font).toBe('<p>عادي <span class="noto-sans-arabic-extrabold">كبير</span> <span class="noto-sans-arabic-regular">ص</span></p>');
    expect(results.script).not.toMatch(/script|onerror/);
    expect(await page.evaluate(() => window.__x ?? null)).toBeNull();
    expectClean(guard);
  });

  test("on an entry, an article's overlay covers nothing", async ({ page, baseURL }) => {
    const entries = ENTRIES.map((entry) => structuredClone(entry));
    entries[0].articles = [
      {
        id: "o",
        title: "غطاء",
        content: '<p style="position:fixed;inset:0;z-index:9999;background:rgba(255,0,0,.5)" class="fixed inset-0 z-50 bg-error" id="overlay">غطاء</p>',
      },
    ];
    const { guard } = await prepare(page, baseURL, {}, { entries });
    await open(page, ENTRY, h1(page));
    const paragraph = page.locator("[data-entry-prose] p").first();
    await expect(paragraph).toHaveText("غطاء");
    expect(await paragraph.evaluate((element) => [element.getAttribute("style"), element.getAttribute("class"), element.id])).toEqual([null, null, ""]);
    expect(await paragraph.evaluate((element) => getComputedStyle(element).position)).toBe("static");
    // The middle of the screen is the page, not the article's paragraph.
    expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("[data-entry-prose]") === null)).toBe(true);
    expectClean(guard);
  });
});
