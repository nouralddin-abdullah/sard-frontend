/* global Buffer */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  EMPTY_NOVEL,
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

    test("guest: the trail, the first section as the h1, the sections as chips, the entries as linked cards", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, WIKI, h1(page));
      await expect(h1(page)).toHaveText("شخصيات");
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
      await expectStructure(page, variant, "شخصيات");
      await shot(page, `wiki-${variant.name}`);

      // Another section: the h1 follows it (as before the redesign); an empty one says so.
      await chips(page).getByRole("radio", { name: "أماكن" }).click();
      await expect(h1(page)).toHaveText("أماكن");
      await expect(cards(page, "أماكن")).toHaveCount(3);
      await chips(page).getByRole("radio", { name: "الأشياء" }).click();
      await expect(h1(page)).toHaveText("الأشياء");
      await expect(page.getByText("لا توجد مداخل في هذا القسم بعد")).toBeVisible();
      await expectStructure(page, variant, "الأشياء");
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
      await expectStructure(page, variant, "شخصيات");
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
      await expectStructure(page, variant, "موسوعة الرواية");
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
      await expect(h1(page)).toHaveText("شخصيات");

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
      await expect(h1(page)).toHaveText("شخصيات");

      // The author of an empty wiki is asked to make a section first.
      await signIn(context, baseURL, { author: true });
      state.author = true;
      state.sections = [];
      await open(page, WIKI, h1(page));
      await expect(page.getByText("ابدأ موسوعة روايتك")).toBeVisible();
      await expect(page.getByRole("button", { name: "قسم جديد" })).toBeVisible();
      await expect(page.getByRole("button", { name: "إضافة مدخل" })).toHaveCount(0);
      await expectStructure(page, variant, "موسوعة الرواية");
      await shot(page, `wiki-empty-author-${variant.name}`);
      expectCleanBut(guard, /status of (404|503)/);
    });

    test("entry states: missing, of another novel, failing, its novel missing, loading", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `${WIKI}/1e2f3a4b-5c6d-4e7f-8a9b-000000000999`, h1(page));
      await expect(page.getByText("ربما حذفه مؤلف الرواية أو تغيّر رابطه.")).toBeVisible();
      await expect(page.getByRole("link", { name: `العودة إلى موسوعة رواية ${NOVEL.title}` })).toHaveAttribute("href", WIKI);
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

      await open(page, `/novel/${MISSING_NOVEL_ID}/wikipedia/${ENTRY_ID}`, h1(page));
      await expect(h1(page)).toHaveText("الرواية غير موجودة");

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
        `POST /api/novels/${NOVEL.id}/entities ${JSON.stringify({ Section: "تعويذات", Icon: "sparkles", Name: "_section_تعويذات" })}`,
      ]);
      // The new section is shown (the h1 follows it), empty, with «إضافة مدخل».
      await expect(h1(page)).toHaveText("تعويذات");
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

    test("a section's edits: the icon while it has entries; renamed and deleted once empty; none without its placeholder", async ({ page, context, baseURL }) => {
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
      expect(state.writes).toEqual([
        `PATCH /api/novels/${NOVEL.id}/entities/${SECTIONS[0].id} ${JSON.stringify({ Section: "شخصيات", Icon: "flag", Name: "_section_شخصيات" })}`,
      ]);
      await expect(h1(page)).toHaveText("شخصيات");

      // «فصيل الظل» has no placeholder row (its id is an entry's): nothing to edit here.
      await chips(page).getByRole("radio", { name: "فصيل الظل" }).click();
      await expect(cards(page, "فصيل الظل")).toHaveCount(1);
      await expect(page.getByRole("button", { name: "تعديل القسم" })).toHaveCount(0);

      // «الأشياء» is empty: renamed, then deleted after a confirmation.
      await chips(page).getByRole("radio", { name: "الأشياء" }).click();
      await page.getByRole("button", { name: "تعديل القسم" }).click();
      sheet = page.getByRole("dialog", { name: "تعديل القسم" });
      await sheet.getByRole("textbox", { name: "اسم القسم" }).fill("الأدوات");
      await sheet.getByRole("button", { name: "حفظ التغييرات" }).click();
      await expect(sheet).toBeHidden();
      await expect(h1(page)).toHaveText("الأدوات");
      expect(state.writes[1]).toBe(
        `PATCH /api/novels/${NOVEL.id}/entities/${SECTIONS[2].id} ${JSON.stringify({ Section: "الأدوات", Icon: "shield", Name: "_section_الأدوات" })}`
      );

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
      expect(state.writes[2]).toBe(`DELETE /api/novels/${NOVEL.id}/entities/${SECTIONS[2].id}`);
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: "حُذف القسم" })).toBeVisible();
      await expect(h1(page)).toHaveText("شخصيات");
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
    await expect(h1(page)).toHaveText("أماكن");
    await page.keyboard.press("End");
    await expect(h1(page)).toHaveText("سكان المدينة");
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
      expect(await expectOneH1(page)).toBe("شخصيات");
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
