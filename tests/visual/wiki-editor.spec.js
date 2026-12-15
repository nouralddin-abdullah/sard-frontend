/* global Buffer */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { solidPng } from "./fixtures/studio.js";
import { DELETED_ID, ENTRY_ID, FOREIGN_ID, NOVEL, THIN_ID, editorGate, wikiApi, wikiState } from "./fixtures/wiki.js";
import {
  VARIANTS,
  badLinks,
  contextOptions,
  expectDocument,
  expectNoHorizontalScroll,
  expectOneH1,
  focused,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phase 5C, the wiki entry editor (docs/design/page-inventory.md §5.0 and "Phase 5C"): /novel/:novelId/wikipedia/
// :entityId/edit, the novel's author's only. C4 screenshots in four variants (plus 768 and 1024) of a full entry, an
// empty one and the sheets; C5 a clean console (the refusals a test asks for aside); C7 one h1 in every state; C8 real
// links; C10 keyboard (sheets and confirms trap the focus and give it back; reorder by the move buttons and the
// handle's arrows); C11 reduced motion; C12 touch targets. Every create, update and delete against mocks
// (fixtures/wiki.js, which stores relationships as the API does, from their source's side), the validation, a server
// refusal and a failed save that keeps the text, the confirms, the leave guard, and one request per double press.
// The head tags (title, noindex) are checked on a build: wiki-editor-meta.build.spec.js.

const TOKEN = "sard-auth-token";
const API_PATH = `/api/novels/${NOVEL.id}/entities`;
const WIKI = `/novel/${NOVEL.id}/wikipedia`;
const ENTRY = `${WIKI}/${ENTRY_ID}`;
const EDIT = (id = ENTRY_ID) => `${WIKI}/${id}/edit`;
const idOf = (n) => `1e2f3a4b-5c6d-4e7f-8a9b-${String(n).padStart(12, "0")}`;
const SALEM = idOf(3);
const MURAD = idOf(4);
const LAYLA = idOf(5);
const KING = idOf(6);
const EMPTY_ID = idOf(600);
const ARTICLE_1 = "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b61";
const ARTICLE_2 = "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b62";
const PNG = solidPng(40, 30);

/** The relationships as the API stores them: from their source's side. Salem's to Saif was made on Salem's page. */
const relations = () => [
  { id: "rel-1", source: ENTRY_ID, target: THIN_ID, relationType: "custom", label: "تلميذ", reverseLabel: "تعرف سرّه", description: "" },
  { id: "rel-3", source: ENTRY_ID, target: MURAD, relationType: "custom", label: "مطارَد", reverseLabel: "عدوّه اللدود منذ الفصل الأول", description: "" },
  { id: "rel-4", source: ENTRY_ID, target: DELETED_ID, relationType: "custom", label: "صديق", reverseLabel: "صديق", description: "" },
  { id: "rel-2", source: SALEM, target: ENTRY_ID, relationType: "custom", label: "الأب الذي ربّاه", reverseLabel: "ابن", description: "" },
];

/** A new entry with nothing in it yet. */
const EMPTY = {
  id: EMPTY_ID,
  novelId: NOVEL.id,
  section: "شخصيات",
  icon: null,
  name: "شخصية جديدة",
  shortDescription: null,
  description: null,
  role: null,
  imageUrl: null,
  attributes: {},
  articles: [],
  galleryImages: [],
  relationships: [],
  createdAt: "2026-12-10T10:00:00.0000000",
  updatedAt: "2026-12-10T10:00:00.0000000",
  isOwner: false,
  isIndexable: false,
};

const LONG_ARTICLE = Array.from(
  { length: 14 },
  (_, n) =>
    `<p>${n % 3 === 0 ? "<strong>الفصل " + (n + 1) + ":</strong> " : ""}حين عاد سيف إلى القرية بعد غياب طويل وجد الورشة مغلقة والكير باردًا، فجلس عند الباب ينتظر أن يعود سالم من السوق، ولم يكن يعرف أن الحرّاس سبقوه إليه بليلة واحدة، وأن الختم الذي على كفّه هو ما جاؤوا يبحثون عنه منذ عشرين عامًا.</p>`
).join("");

/** The editor's state: the author signed in, the relationships stored by direction, an empty entry and a long article. */
const editorState = (overrides = {}) => {
  const state = wikiState({ author: true, relations: relations(), ...overrides });
  state.entries.push(structuredClone(EMPTY));
  return state;
};

const signIn = async (context, baseURL, { author = true } = {}) => {
  setSession({ author });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await wikiApi(page, overrides.state ?? editorState(overrides));
  return { guard, state };
};

const open = async (page, path = EDIT()) => {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

/** C5, with the failed requests a test asked for (the browser logs each 4xx/5xx answer as a console error). */
const expectClean = ({ errors, network }, statuses = []) => {
  const allowed = new RegExp(`status of (${statuses.join("|") || "none"})`);
  expect(errors.filter((error) => !allowed.test(error)), "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

const writesOf = (state, prefix) => state.writes.filter((write) => write.startsWith(prefix));
const bodyOf = (write, prefix) => JSON.parse(write.slice(prefix.length));
const toast = (page, text) => page.locator("[data-sonner-toast]").filter({ hasText: text });
const section = (page, id) => page.locator(`#${id}`);
const field = (page, sectionId, label) => section(page, sectionId).getByLabel(label, { exact: true });
const articleRows = (page) => page.getByRole("list", { name: "مقالات المدخل" }).getByRole("listitem");
const imageRows = (page) => page.getByRole("list", { name: "صور المعرض" }).getByRole("listitem");
const relationRows = (page) => page.getByRole("list", { name: "علاقات المدخل" }).getByRole("listitem");
const dialog = (page, name) => page.getByRole("dialog", { name });
const confirm = (page, name) => page.getByRole("alertdialog", { name });
const focusedName = async (page) => (await focused(page))?.name;

/** Chooses an item of a row's «⋮» menu (a popover from 768). */
const menu = async (page, trigger, item) => {
  await page.getByRole("button", { name: trigger }).click();
  await page.getByRole("menuitem", { name: item }).click();
};

/** Types into the article sheet's editor. */
const typeArticle = async (page, sheet, text) => {
  await sheet.getByRole("textbox", { name: "نص المقالة" }).click();
  await page.keyboard.type(text);
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12: the editor in the four variants.

for (const variant of VARIANTS) {
  test.describe(`the editor at ${variant.name}`, () => {
    test.use(contextOptions(variant));
    const phone = variant.width < 600;

    test("a full entry: details, many attributes, articles, a gallery and relationships", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page);
      await expectDocument(page, variant.theme);
      expect(await expectOneH1(page)).toBe("سيف بن الحدّاد");
      await expect(field(page, "details", "الاسم")).toHaveValue("سيف بن الحدّاد");
      await expect(articleRows(page)).toHaveCount(2);
      await expect(imageRows(page)).toHaveCount(5);
      await expect(relationRows(page)).toHaveCount(4);
      // From this entry's side, whichever entry each relationship was made from.
      await expect(relationRows(page).filter({ hasText: "سالم الحدّاد" })).toContainText("سالم الحدّاد: الأب الذي ربّاه");
      await expect(relationRows(page).filter({ hasText: "سالم الحدّاد" })).toContainText("سيف بن الحدّاد: ابن");
      await expect(relationRows(page).filter({ hasText: "مدخل محذوف" })).toHaveCount(1);
      await expectNoHorizontalScroll(page);
      expect(await badLinks(page)).toEqual([]);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await settle(page);
      await screenshot(page, `wiki-editor-full-${variant.name}`);
      expectClean(guard);
    });

    test("an empty entry", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, EDIT(EMPTY_ID));
      expect(await expectOneH1(page)).toBe("شخصية جديدة");
      for (const text of ["لا سمات بعد.", "لا مقالات بعد.", "لا صور بعد.", "لا علاقات بعد."]) {
        await expect(page.getByText(text)).toBeVisible();
      }
      await expect(section(page, "details").getByRole("button", { name: "اختيار صورة" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "main" })).toEqual([]);
      await settle(page);
      await screenshot(page, `wiki-editor-empty-${variant.name}`);
      expectClean(guard);
    });

    test("the sheets: a long article and its preview, a new relationship, a picture", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const state = editorState();
      state.entries[0].articles.push({ id: "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b63", title: "عودة سيف إلى القرية", content: LONG_ARTICLE, orderIndex: 2 });
      const { guard } = await prepare(page, baseURL, {}, { state });
      await open(page);
      await page.getByRole("button", { name: "تعديل «عودة سيف إلى القرية»" }).click();
      const sheet = dialog(page, "تعديل «عودة سيف إلى القرية»");
      await expect(sheet.getByRole("textbox", { name: "نص المقالة" })).toContainText("حين عاد سيف");
      await expectNoHorizontalScroll(page);
      if (phone) expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
      await settle(page);
      await screenshot(page, `wiki-editor-article-sheet-${variant.name}`, { fullPage: false });
      await sheet.getByRole("radio", { name: "معاينة" }).click();
      await expect(sheet.locator("[data-entry-prose]")).toContainText("حين عاد سيف");
      await screenshot(page, `wiki-editor-article-preview-${variant.name}`, { fullPage: false });
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();

      await page.getByRole("button", { name: "إضافة علاقة" }).click();
      const add = dialog(page, "علاقة جديدة");
      await add.getByLabel("ابحث عن مدخل").fill("ليلى");
      await add.getByRole("button", { name: /ليلى/ }).click();
      await add.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("صديق");
      if (phone) expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
      await screenshot(page, `wiki-editor-relationship-sheet-${variant.name}`, { fullPage: false });
      await page.keyboard.press("Escape");
      // Typed text: closing asks first.
      const discard = page.getByRole("alertdialog", { name: "تجاهل ما كتبته؟" });
      await expect(discard).toBeVisible();
      await settle(page);
      await screenshot(page, `wiki-editor-discard-question-${variant.name}`, { fullPage: false });
      await discard.getByRole("button", { name: "تجاهل", exact: true }).click();
      await expect(discard).toBeHidden();

      await page.getByRole("button", { name: "إضافة صورة" }).click();
      const upload = dialog(page, "صورة جديدة");
      await upload.locator('input[type="file"]').setInputFiles({ name: "saif.png", mimeType: "image/png", buffer: PNG });
      await upload.getByLabel("وصف الصورة (اختياري)").fill("سيف عند البوابة");
      await screenshot(page, `wiki-editor-picture-sheet-${variant.name}`, { fullPage: false });
      expectClean(guard);
    });
  });
}

for (const width of [768, 1024]) {
  test.describe(`spot check at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: width === 768 ? "dark" : "light" }));

    test("the full entry: one h1, no sideways scroll", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page);
      await expectOneH1(page);
      await expectNoHorizontalScroll(page);
      await settle(page);
      await screenshot(page, `wiki-editor-full-${width}`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Who sees what, and the page's states.

test.describe("the page's states (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a member who isn't the novel's author gets the not-found state, and nothing to edit", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: false });
    const { guard, state } = await prepare(page, baseURL, {}, { author: false });
    await open(page);
    expect(await expectOneH1(page)).toBe("الصفحة غير موجودة");
    await expect(page.getByRole("link", { name: "العودة إلى موسوعة الرواية" })).toHaveAttribute("href", WIKI);
    await expect(page.locator("form")).toHaveCount(0);
    await screenshot(page, "wiki-editor-not-author-1440", { fullPage: false });
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("a guest is sent to sign in, and comes back after", async ({ page, baseURL }) => {
    setSession({});
    const { guard } = await prepare(page, baseURL);
    await page.goto(EDIT());
    await expect(page).toHaveURL(/\/login$/);
    const remembered = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path") ?? "null")?.path);
    expect(remembered).toBe(EDIT());
    expectClean(guard);
  });

  test("an entry that doesn't exist, another novel's, a section's row: not found", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = editorState();
    state.entries.push({ ...structuredClone(EMPTY), id: idOf(700), name: "_section_الأماكن", section: "الأماكن" });
    const { guard } = await prepare(page, baseURL, {}, { state });
    for (const id of [idOf(404), FOREIGN_ID, idOf(700)]) {
      await open(page, EDIT(id));
      expect(await expectOneH1(page)).toBe("الصفحة غير موجودة");
    }
    expectClean(guard, [404]);
  });

  test("a failure to load says why and retries", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    state.fail.add("entry");
    await open(page);
    await expect(page.getByRole("alert")).toContainText("حدث خطأ في الخادم.");
    await expectOneH1(page);
    state.fail.delete("entry");
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(field(page, "details", "الاسم")).toHaveValue("سيف بن الحدّاد");
    expectClean(guard, [503]);
  });

  test("a session that ended asks her to sign in again", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, {}, { author: false });
    await page.route("**/api/User/my-profile", (route) => route.fulfill({ status: 401, body: "" }));
    await open(page);
    expect(await expectOneH1(page)).toBe("سجّل الدخول لتعديل المدخل");
    await page.locator("main").getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expectClean(guard, [401]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The writes, against mocks (1440 dark).

test.describe("the details", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a save sends only what changed; the entry moves to another section, or to a new one made first", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    const patch = `PATCH ${API_PATH}/${ENTRY_ID} `;
    await field(page, "details", "الدور").fill("الوريث");
    await field(page, "details", "الوصف").fill("وصف جديد.\n\nفقرة ثانية.");
    await expect(section(page, "details").getByText("لم يُحفظ", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(toast(page, "حُفظت التفاصيل")).toBeVisible();
    // (The browser sends a field's line breaks as "\r\n".)
    const lines = (body) => Object.fromEntries(Object.entries(body).map(([key, value]) => [key, value.replace(/\r\n/g, "\n")]));
    expect(writesOf(state, patch).map((write) => lines(bodyOf(write, patch)))).toEqual([{ Role: "الوريث", Description: "وصف جديد.\n\nفقرة ثانية." }]);
    await expect(section(page, "details").getByText("لم يُحفظ", { exact: true })).toHaveCount(0);

    // Another section: the section alone, with the section's icon (a section's icon is its oldest row's).
    await field(page, "details", "القسم").selectOption("أماكن");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect.poll(() => writesOf(state, patch).length).toBe(2);
    expect(bodyOf(writesOf(state, patch)[1], patch)).toEqual({ Section: "أماكن", Icon: "map-pin" });

    // A new section that the wiki has under another spelling is refused; a new one is made first, then the entry moves.
    await field(page, "details", "القسم").selectOption({ label: "قسم جديد…" });
    await expect(page.getByLabel("اسم القسم الجديد")).toBeFocused();
    await page.getByLabel("اسم القسم الجديد").fill("الاشياء");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByText("في الموسوعة قسم بهذا الاسم: «الأشياء». اختره من القائمة.")).toBeVisible();
    await page.getByLabel("اسم القسم الجديد").fill("الفصائل");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect.poll(() => writesOf(state, patch).length).toBe(3);
    const post = `POST ${API_PATH} `;
    expect(writesOf(state, post).map((write) => bodyOf(write, post))).toEqual([{ Name: "_section_الفصائل", Section: "الفصائل", Icon: "users" }]);
    expect(bodyOf(writesOf(state, patch)[2], patch)).toEqual({ Section: "الفصائل", Icon: "users" });
    await expect(field(page, "details", "القسم")).toHaveValue("الفصائل");
    expectClean(guard);
  });

  test("what is wrong is said under its field, and nothing is sent", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    await field(page, "details", "الاسم").fill("  ");
    await field(page, "details", "الدور").fill("");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByText("اكتب اسم المدخل")).toBeVisible();
    await expect(field(page, "details", "الاسم")).toBeFocused();
    await expect(field(page, "details", "الاسم")).toHaveAttribute("aria-invalid", "true");
    await expect(section(page, "details").getByText("إفراغ هذا الحقل غير متاح في المحرّر حاليًا.", { exact: false })).toBeVisible();
    await field(page, "details", "الاسم").fill("_section_سيف");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByText("اكتب اسمًا فيه حرف أو رقم واحد على الأقل")).toBeVisible();
    await screenshot(page, "wiki-editor-details-invalid-1440", { locator: section(page, "details") });
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("a refusal under its field, a server failure above the bar: the text stays", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    state.refuse.add("patchValidation");
    await field(page, "details", "الاسم").fill("سيف بن الحدّاد بن سالم");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByText("يجب ألا يتجاوز اسم المدخل 200 حرف").first()).toBeVisible();
    await expect(section(page, "details").getByRole("alert")).toContainText("يجب ألا يتجاوز اسم المدخل 200 حرف");
    await expect(field(page, "details", "الاسم")).toHaveValue("سيف بن الحدّاد بن سالم");
    state.refuse.delete("patchValidation");
    state.refuse.add("patchServer");
    await field(page, "details", "الوصف المختصر").fill("وصف مختصر لم يُحفظ");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByRole("alert")).toContainText("حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.");
    await expect(field(page, "details", "الوصف المختصر")).toHaveValue("وصف مختصر لم يُحفظ");
    await expect(field(page, "details", "الاسم")).toHaveValue("سيف بن الحدّاد بن سالم");
    await screenshot(page, "wiki-editor-details-failed-1440", { locator: section(page, "details") });
    state.refuse.delete("patchServer");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(toast(page, "حُفظت التفاصيل")).toBeVisible();
    expect(writesOf(state, "PATCH")).toHaveLength(3);
    expectClean(guard, [400, 500]);
  });

  test("the picture: a GIF is refused here; a PNG goes with the save", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    const input = section(page, "details").locator('input[type="file"]');
    await input.setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
    await expect(section(page, "details").getByRole("alert")).toContainText("الصورة يجب أن تكون بصيغة JPEG أو PNG أو WebP.");
    await input.setInputFiles({ name: "saif.png", mimeType: "image/png", buffer: PNG });
    await expect(section(page, "details").getByText("تُرفع الصورة الجديدة عند حفظ التفاصيل.")).toBeVisible();
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(toast(page, "حُفظت التفاصيل")).toBeVisible();
    expect(writesOf(state, "PATCH").map((write) => bodyOf(write, `PATCH ${API_PATH}/${ENTRY_ID} `))).toEqual([{ ImageFile: "(file)" }]);
    expectClean(guard);
  });

  test("an entry linked twice with one other: the API can't save its details, and the page says why", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = editorState();
    state.relations.push({ id: "rel-9", source: ENTRY_ID, target: SALEM, relationType: "custom", label: "منافس", reverseLabel: "منافس", description: "" });
    const { guard } = await prepare(page, baseURL, {}, { state });
    await open(page);
    await expect(section(page, "relationships")).toContainText("لهذا المدخل أكثر من علاقة مع «سالم الحدّاد»");
    await field(page, "details", "الدور").fill("الوريث");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByRole("alert")).toContainText("ما دامت له أكثر من علاقة مع «سالم الحدّاد»");
    await expect(field(page, "details", "الدور")).toHaveValue("الوريث");
    expectClean(guard, [500]);
  });
});

test.describe("the attributes", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("edited, added and removed (confirmed by name), saved over the attributes as the API has them now", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    await field(page, "attributes", "العمر").fill("21");
    await page.getByRole("button", { name: "حذف السمة «السلاح»" }).click();
    const ask = confirm(page, "حذف السمة «السلاح»؟");
    await expect(ask).toContainText("تُحذف السمة من المدخل حين تحفظ السمات");
    await ask.getByRole("button", { name: "حذف السمة" }).click();
    await expect(field(page, "attributes", "السلاح")).toHaveCount(0);
    await page.getByRole("button", { name: "إضافة سمة" }).click();
    const sheet = dialog(page, "سمة جديدة");
    await sheet.getByLabel("اسم السمة").fill("العُمر");
    await sheet.getByLabel("القيمة").fill("ثلاثون");
    await sheet.getByRole("button", { name: "إضافة" }).click();
    await expect(sheet.getByText("للمدخل سمة بهذا الاسم")).toBeVisible();
    await sheet.getByLabel("اسم السمة").fill("الخاتم");
    await sheet.getByRole("radio", { name: "قائمة" }).click();
    await sheet.getByLabel("العناصر").fill("* خاتم أمه\n\n- خاتم الحدّاد");
    await sheet.getByRole("button", { name: "إضافة" }).click();
    await expect(sheet).toBeHidden();
    await expect(field(page, "attributes", "الخاتم")).toHaveValue("خاتم أمه\nخاتم الحدّاد");
    // Meanwhile another tab changed one she didn't touch.
    state.entries[0].attributes.الحالة = "مفقود";
    await page.getByRole("button", { name: "حفظ السمات" }).click();
    await expect(toast(page, "حُفظت السمات")).toBeVisible();
    const patch = `PATCH ${API_PATH}/${ENTRY_ID} `;
    const sent = JSON.parse(bodyOf(writesOf(state, patch)[0], patch).AttributesJson);
    expect(sent).toEqual({
      العمر: "21",
      الموطن: "قرية الحدّادين",
      "لون العينين": "رماديّتان",
      الطول: 182,
      القوى: ["الختم الملكي", "مقاومة النار", "قراءة المعادن"],
      "نقاط الضعف": ["الثقة الزائدة بمن يحب", "الماء العميق"],
      "أول ظهور": "الفصل الأول: ليلة النار",
      الحالة: "مفقود",
      "اللقب في القرية": "ابن الحدّاد الذي لا تحرقه النار، كما يناديه الأطفال حين يمرّ بالسوق",
      "": "بلا اسم",
      الخاتم: ["خاتم أمه", "خاتم الحدّاد"],
    });
    expect(writesOf(state, patch)).toHaveLength(1);
    await expect(section(page, "attributes").getByRole("button", { name: "حفظ السمات" })).toHaveCount(0);
    expectClean(guard);
  });

  test("an emptied value is refused; a failed save keeps every row; «تراجع» brings them back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, {});
    await open(page);
    await field(page, "attributes", "الموطن").fill(" ");
    await page.getByRole("button", { name: "حفظ السمات" }).click();
    await expect(section(page, "attributes").getByText("اكتب قيمة السمة")).toBeVisible();
    await expect(field(page, "attributes", "الموطن")).toBeFocused();
    expect(state.writes).toEqual([]);
    await field(page, "attributes", "الموطن").fill("المدينة البيضاء");
    state.refuse.add("patchServer");
    await page.getByRole("button", { name: "حفظ السمات" }).click();
    await expect(section(page, "attributes").getByRole("alert")).toContainText("حدث خطأ غير متوقع");
    await expect(field(page, "attributes", "الموطن")).toHaveValue("المدينة البيضاء");
    await section(page, "attributes").getByRole("button", { name: "تراجع", exact: true }).click();
    await expect(field(page, "attributes", "الموطن")).toHaveValue("قرية الحدّادين");
    expectClean(guard, [500]);
  });
});

test.describe("the articles", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("added, edited (only what changed) and deleted (confirmed by title)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    let sheet = dialog(page, "مقالة جديدة");
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await expect(sheet.getByText("اكتب نص المقالة")).toBeVisible();
    expect(state.writes).toEqual([]);
    await sheet.getByLabel("عنوان المقالة (اختياري)").fill("ليلة النار");
    await typeArticle(page, sheet, "احترق مخزن الحدّادين في ليلة بلا قمر.");
    await sheet.getByRole("button", { name: "عريض" }).click();
    await page.keyboard.type(" ولم يحترق سيف.");
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await expect(toast(page, "أُضيفت المقالة")).toBeVisible();
    await expect(sheet).toBeHidden();
    const add = `POST ${API_PATH}/${ENTRY_ID}/articles `;
    expect(writesOf(state, add).map((write) => bodyOf(write, add))).toEqual([
      { title: "ليلة النار", content: "<p>احترق مخزن الحدّادين في ليلة بلا قمر.<strong> ولم يحترق سيف.</strong></p>", orderIndex: 2 },
    ]);
    await expect(articleRows(page)).toHaveCount(3);
    await expect(page.getByRole("button", { name: "مقالة جديدة" })).toBeFocused();

    await page.getByRole("button", { name: "تعديل «الختم»" }).click();
    sheet = dialog(page, "تعديل «الختم»");
    await sheet.getByLabel("عنوان المقالة (اختياري)").fill("الختم الملكي");
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    await expect(toast(page, "حُفظت المقالة")).toBeVisible();
    const edit = `PATCH ${API_PATH}/articles/${ARTICLE_1} `;
    expect(writesOf(state, edit).map((write) => bodyOf(write, edit))).toEqual([{ title: "الختم الملكي" }]);

    await menu(page, "خيارات «النشأة في القرية»", "حذف المقالة");
    const ask = confirm(page, "حذف «النشأة في القرية»؟");
    await expect(ask).toContainText("ستُحذف المقالة من المدخل");
    await screenshot(page, "wiki-editor-confirm-article-1440", { fullPage: false });
    await ask.getByRole("button", { name: "حذف المقالة" }).click();
    await expect(toast(page, "حُذفت المقالة")).toBeVisible();
    expect(writesOf(state, "DELETE")).toEqual([`DELETE ${API_PATH}/articles/${ARTICLE_2}`]);
    await expect(articleRows(page)).toHaveCount(2);
    expectClean(guard);
  });

  test("a failed save keeps the sheet open with every word; closing an unsaved article asks", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    state.refuse.add("article");
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    const sheet = dialog(page, "مقالة جديدة");
    await sheet.getByLabel("عنوان المقالة (اختياري)").fill("ما لم يُحفظ");
    await typeArticle(page, sheet, "نص طويل كتبته ولا أريد أن يضيع.");
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await expect(sheet.getByRole("alert")).toContainText("حدث خطأ غير متوقع");
    await expect(sheet.getByRole("textbox", { name: "نص المقالة" })).toContainText("نص طويل كتبته ولا أريد أن يضيع.");
    await expect(sheet.getByLabel("عنوان المقالة (اختياري)")).toHaveValue("ما لم يُحفظ");
    await screenshot(page, "wiki-editor-article-failed-1440", { fullPage: false });

    await page.keyboard.press("Escape");
    const ask = confirm(page, "تجاهل ما كتبته؟");
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("textbox", { name: "نص المقالة" })).toContainText("نص طويل كتبته ولا أريد أن يضيع.");
    state.refuse.delete("article");
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await expect(toast(page, "أُضيفت المقالة")).toBeVisible();

    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    await typeArticle(page, dialog(page, "مقالة جديدة"), "مسودة أتجاهلها");
    await page.keyboard.press("Escape");
    await confirm(page, "تجاهل ما كتبته؟").getByRole("button", { name: "تجاهل" }).click();
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    await expect(dialog(page, "مقالة جديدة").getByRole("textbox", { name: "نص المقالة" })).not.toContainText("مسودة");
    expectClean(guard, [500]);
  });

  test("a stored article is cleaned before editing: the old font class stays, what the editor can't keep is said", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = editorState();
    state.entries[0].articles[0].content =
      '<p>نص <span class="noto-sans-arabic-extrabold x-overlay" style="position:fixed;inset:0">ثقيل</span> وصورة <img src="https://images.test/a.png" onerror="window.__xss=1"></p><script>window.__xss=2</script>';
    const { guard } = await prepare(page, baseURL, {}, { state });
    await open(page);
    await page.getByRole("button", { name: "تعديل «الختم»" }).click();
    const sheet = dialog(page, "تعديل «الختم»");
    await expect(sheet).toContainText("في هذه المقالة صور لا يحفظها المحرّر");
    const heavy = sheet.locator(".ProseMirror span");
    await expect(heavy).toHaveCount(1);
    await expect(heavy).toHaveAttribute("class", "noto-sans-arabic-extrabold");
    await expect(heavy).not.toHaveAttribute("style", /./);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    // Nothing changed: «حفظ المقالة» just closes it.
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    await expect(sheet).toBeHidden();
    expect(state.writes).toEqual([]);
    await page.getByRole("button", { name: "تعديل «الختم»" }).click();
    await sheet.getByRole("textbox", { name: "نص المقالة" }).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" جديد");
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    await expect(sheet).toBeHidden();
    const edit = `PATCH ${API_PATH}/articles/${ARTICLE_1} `;
    const { content } = bodyOf(writesOf(state, edit)[0], edit);
    expect(content).toContain('<span class="noto-sans-arabic-extrabold">ثقيل</span>');
    expect(content).not.toMatch(/style=|<img|<script|onerror/);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expectClean(guard);
  });

  test("reordered by keyboard (the move buttons and the handle's arrows), then saved; a stale list is read again", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "نقل «الختم» لأسفل" }).focus();
    await page.keyboard.press("Enter");
    await expect(articleRows(page).first()).toContainText("النشأة في القرية");
    // At the bottom «لأسفل» turns off: «لأعلى» of the same article has the focus.
    expect(await focusedName(page)).toBe("نقل «الختم» لأعلى");
    await expect(page.locator("#articles [aria-live]")).toHaveText("«الختم» الآن في المكان 2 من 2");
    await expect(section(page, "articles").getByText("تغيّر ترتيب المقالات ولم يُحفظ بعد.")).toBeVisible();
    // The handle: back up and down again.
    await page.getByRole("button", { name: "نقل «الختم»", exact: true }).focus();
    await page.keyboard.press("ArrowUp");
    await expect(articleRows(page).first()).toContainText("الختم");
    await expect(section(page, "articles").getByRole("button", { name: "حفظ الترتيب" })).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(articleRows(page).first()).toContainText("النشأة في القرية");
    await screenshot(page, "wiki-editor-articles-reordered-1440", { locator: section(page, "articles") });

    // Saved; then a stale order (an article added elsewhere) is refused and read again.
    state.refuse.add("articleOrder");
    await section(page, "articles").getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(toast(page, "تغيّرت مقالات المدخل منذ فتحت الصفحة")).toBeVisible();
    await expect(articleRows(page).first()).toContainText("النشأة في القرية");
    state.refuse.delete("articleOrder");
    await section(page, "articles").getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(toast(page, "حُفظ ترتيب المقالات")).toBeVisible();
    const order = `PATCH ${API_PATH}/${ENTRY_ID}/articles/reorder `;
    expect(writesOf(state, order).map((write) => bodyOf(write, order))).toEqual([
      [ARTICLE_2, ARTICLE_1],
      [ARTICLE_2, ARTICLE_1],
    ]);
    await expect(articleRows(page).first()).toContainText("النشأة في القرية");
    await expect(section(page, "articles").getByRole("button", { name: "حفظ الترتيب" })).toHaveCount(0);
    expectClean(guard, [400]);
  });
});

test.describe("the gallery", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a picture uploaded with a caption (a GIF refused first), a caption edited, one deleted, the order saved", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "إضافة صورة" }).click();
    const sheet = dialog(page, "صورة جديدة");
    const input = sheet.locator('input[type="file"]');
    await input.setInputFiles({ name: "x.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
    await expect(sheet.getByRole("alert")).toContainText("الصورة يجب أن تكون بصيغة JPEG أو PNG أو WebP.");
    await sheet.getByRole("button", { name: "رفع الصورة" }).click();
    await expect(sheet.getByRole("alert")).toContainText("اختر صورة");
    expect(state.writes).toEqual([]);
    await input.setInputFiles({ name: "saif.png", mimeType: "image/png", buffer: PNG });
    await sheet.getByLabel("وصف الصورة (اختياري)").fill("سيف عند البوابة");
    await sheet.getByRole("button", { name: "رفع الصورة" }).click();
    await expect(toast(page, "أُضيفت الصورة إلى المعرض")).toBeVisible();
    const upload = `POST ${API_PATH}/${ENTRY_ID}/gallery `;
    expect(writesOf(state, upload).map((write) => bodyOf(write, upload))).toEqual([
      { EntityId: ENTRY_ID, ImageFile: "file:saif.png", Caption: "سيف عند البوابة", OrderIndex: "5" },
    ]);
    await expect(imageRows(page)).toHaveCount(6);

    await page.getByRole("button", { name: "تعديل وصف الصورة 3" }).click();
    const caption = dialog(page, "وصف الصورة 3");
    await caption.getByLabel("الوصف").fill("سيف في السوق");
    await caption.getByRole("button", { name: "حفظ الوصف" }).click();
    await expect(toast(page, "حُفظ الوصف")).toBeVisible();
    expect(writesOf(state, `PATCH ${API_PATH}/gallery/g3`)).toEqual([`PATCH ${API_PATH}/gallery/g3 {"imageId":"g3","caption":"سيف في السوق"}`]);

    await menu(page, "خيارات الصورة 2", "حذف الصورة");
    const ask = confirm(page, "حذف الصورة 2؟");
    await expect(ask).toContainText("ستُحذف الصورة «الختم على كفّه الأيمن ليلة النار» من معرض المدخل");
    await ask.getByRole("button", { name: "حذف الصورة" }).click();
    await expect(toast(page, "حُذفت الصورة")).toBeVisible();
    expect(writesOf(state, "DELETE")).toEqual([`DELETE ${API_PATH}/gallery/g2`]);
    await expect(imageRows(page)).toHaveCount(5);

    await page.getByRole("button", { name: "نقل الصورة 1 لأسفل" }).click();
    await section(page, "gallery").getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(toast(page, "حُفظ ترتيب الصور")).toBeVisible();
    const order = `PATCH ${API_PATH}/${ENTRY_ID}/gallery/reorder `;
    const ids = bodyOf(writesOf(state, order)[0], order);
    expect(ids.slice(0, 3)).toEqual(["g3", "g1", "g4"]);
    expect(ids).toHaveLength(5);
    expectClean(guard);
  });
});

test.describe("the relationships", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a new one, from this entry; an entry already linked (either way) can't be picked twice", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = editorState();
    // The king's link to Saif has no reverse label: Saif's page doesn't show it, the king's does.
    state.relations.push({ id: "rel-5", source: KING, target: ENTRY_ID, relationType: "custom", label: "عدو", reverseLabel: null, description: "" });
    const { guard } = await prepare(page, baseURL, {}, { state });
    await open(page);
    await page.getByRole("button", { name: "إضافة علاقة" }).click();
    const sheet = dialog(page, "علاقة جديدة");
    await expect(sheet.getByRole("button", { name: /الساحرة نوار/ })).toBeDisabled();
    await expect(sheet.getByRole("button", { name: /سيف بن الحدّاد/ })).toHaveCount(0);
    await sheet.getByLabel("ابحث عن مدخل").fill("الملك");
    await sheet.getByRole("button", { name: /الملك الجديد/ }).click();
    await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("خصم");
    await sheet.getByLabel(/^«الملك الجديد» بالنسبة إلى/).fill("عدو");
    await sheet.getByRole("button", { name: "إضافة العلاقة" }).click();
    await expect(sheet.getByRole("alert")).toContainText("بين «سيف بن الحدّاد» و«الملك الجديد» علاقة بالفعل");
    expect(writesOf(state, "POST")).toEqual([]);

    await sheet.getByRole("button", { name: "تغيير" }).click();
    await sheet.getByLabel("ابحث عن مدخل").fill("ليلي");
    await sheet.getByRole("button", { name: /ليلى/ }).click();
    // What she wrote for the king stays when she picks another entry; emptied, both sides are asked for.
    await expect(sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى «ليلى»/)).toHaveValue("خصم");
    await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("");
    await sheet.getByLabel(/^«ليلى» بالنسبة إلى/).fill("");
    await sheet.getByRole("button", { name: "إضافة العلاقة" }).click();
    await expect(sheet.getByText("اكتب العلاقة")).toHaveCount(2);
    await expect(sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/)).toBeFocused();
    await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("صديق");
    // The common words fill their own field.
    await sheet.getByRole("group", { name: /^كلمات شائعة لـ: «ليلى»/ }).getByRole("button", { name: "صديق" }).click();
    await expect(sheet.getByLabel(/^«ليلى» بالنسبة إلى/)).toHaveValue("صديق");
    await sheet.getByLabel(/^«ليلى» بالنسبة إلى/).fill("صديقة");
    await sheet.getByRole("button", { name: "إضافة العلاقة" }).click();
    await expect(toast(page, "أُضيفت العلاقة")).toBeVisible();
    const post = `POST ${API_PATH}/relationships `;
    expect(writesOf(state, post).map((write) => bodyOf(write, post))).toEqual([
      { sourceEntityId: ENTRY_ID, targetEntityId: LAYLA, relationType: "custom", label: "صديق", reverseLabel: "صديقة", description: "" },
    ]);
    await expect(relationRows(page).filter({ hasText: "ليلى" })).toContainText("ليلى: صديقة");
    expectClean(guard);
  });

  test("edited from either side, the labels land the right way round; deleted, confirmed by the other entry's name", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    const row = (id) => state.relations.find((relation) => relation.id === id);

    // Made from this entry: one write.
    await menu(page, "خيارات العلاقة مع «الساحرة نوار»", "تعديل العلاقة");
    let sheet = dialog(page, "العلاقة مع «الساحرة نوار»");
    await expect(sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/)).toHaveValue("تلميذ");
    await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("تلميذها الوحيد");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect(toast(page, "حُفظت العلاقة")).toBeVisible();
    await expect(sheet).toBeHidden();
    expect(writesOf(state, `PATCH ${API_PATH}/relationships/rel-1`)).toHaveLength(1);
    expect(row("rel-1")).toMatchObject({ source: ENTRY_ID, label: "تلميذها الوحيد", reverseLabel: "تعرف سرّه" });

    // Made from Salem's page: written, read back the wrong way round, written again swapped.
    await menu(page, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
    sheet = dialog(page, "العلاقة مع «سالم الحدّاد»");
    await expect(sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/)).toHaveValue("ابن");
    await expect(sheet.getByLabel(/^«سالم الحدّاد» بالنسبة إلى/)).toHaveValue("الأب الذي ربّاه");
    await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("الابن بالتبنّي");
    await sheet.getByLabel(/^«سالم الحدّاد» بالنسبة إلى/).fill("الأب");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect(sheet).toBeHidden();
    expect(writesOf(state, `PATCH ${API_PATH}/relationships/rel-2`)).toHaveLength(2);
    expect(row("rel-2")).toMatchObject({ source: SALEM, target: ENTRY_ID, label: "الأب", reverseLabel: "الابن بالتبنّي" });
    const salem = relationRows(page).filter({ hasText: "سالم الحدّاد" });
    await expect(salem).toContainText("سالم الحدّاد: الأب");
    await expect(salem).toContainText("سيف بن الحدّاد: الابن بالتبنّي");
    // Its side is known now: one write.
    await menu(page, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
    sheet = dialog(page, "العلاقة مع «سالم الحدّاد»");
    await sheet.getByLabel(/^«سالم الحدّاد» بالنسبة إلى/).fill("الأب الذي ربّاه");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect.poll(() => writesOf(state, `PATCH ${API_PATH}/relationships/rel-2`).length).toBe(3);
    await expect(sheet).toBeHidden();
    expect(row("rel-2")).toMatchObject({ label: "الأب الذي ربّاه", reverseLabel: "الابن بالتبنّي" });

    await menu(page, "خيارات العلاقة مع «قائد الحرّاس مراد بن عاصم الملقّب بالصقر الأسود»", "حذف العلاقة");
    const ask = confirm(page, "حذف العلاقة مع «قائد الحرّاس مراد بن عاصم الملقّب بالصقر الأسود»؟");
    await ask.getByRole("button", { name: "حذف العلاقة" }).click();
    await expect(toast(page, "حُذفت العلاقة")).toBeVisible();
    expect(writesOf(state, "DELETE")).toEqual([`DELETE ${API_PATH}/relationships/rel-3`]);
    await expect(relationRows(page)).toHaveCount(3);
    expectClean(guard);
  });
});

test.describe("deleting the entry", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("confirmed by its name; then the wiki, in the editor's place", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, ENTRY);
    await page.getByRole("link", { name: "تعديل المدخل" }).click();
    await expect(field(page, "details", "الاسم")).toHaveValue("سيف بن الحدّاد");
    await field(page, "details", "الدور").fill("لم يُحفظ");
    await page.getByRole("button", { name: "حذف المدخل" }).click();
    const ask = confirm(page, "حذف «سيف بن الحدّاد»؟");
    await expect(ask).toContainText("ومعه مقالاته وصوره وعلاقاته");
    await ask.getByRole("button", { name: "حذف المدخل" }).click();
    await expect(page).toHaveURL(new RegExp(`${WIKI}$`));
    await expect(toast(page, "حُذف «سيف بن الحدّاد» من الموسوعة")).toBeVisible();
    expect(writesOf(state, "DELETE")).toEqual([`DELETE ${API_PATH}/${ENTRY_ID}`]);
    expect(writesOf(state, "PATCH")).toEqual([]);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${ENTRY}$`));
    expectClean(guard, [404]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// One press, one request: a double press on every write, held back until the test lets it through.

const PRESSES = [
  {
    name: "the details' save",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID} `,
    setup: (page) => field(page, "details", "الدور").fill("الوريث"),
    button: (page) => page.getByRole("button", { name: "حفظ التفاصيل" }),
  },
  {
    name: "a picture's upload (with the details)",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID} `,
    setup: (page) =>
      section(page, "details").locator('input[type="file"]').setInputFiles({ name: "saif.png", mimeType: "image/png", buffer: PNG }),
    button: (page) => page.getByRole("button", { name: "حفظ التفاصيل" }),
  },
  {
    name: "the attributes' save",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID} `,
    setup: (page) => field(page, "attributes", "العمر").fill("21"),
    button: (page) => page.getByRole("button", { name: "حفظ السمات" }),
  },
  {
    name: "a new article",
    prefix: `POST ${API_PATH}/${ENTRY_ID}/articles`,
    setup: async (page) => {
      await page.getByRole("button", { name: "مقالة جديدة" }).click();
      await typeArticle(page, dialog(page, "مقالة جديدة"), "نص");
    },
    button: (page) => dialog(page, "مقالة جديدة").getByRole("button", { name: "إضافة المقالة" }),
  },
  {
    name: "an article's save",
    prefix: `PATCH ${API_PATH}/articles/${ARTICLE_1}`,
    setup: async (page) => {
      await page.getByRole("button", { name: "تعديل «الختم»" }).click();
      await dialog(page, "تعديل «الختم»").getByLabel("عنوان المقالة (اختياري)").fill("الختم الملكي");
    },
    button: (page) => dialog(page, "تعديل «الختم»").getByRole("button", { name: "حفظ المقالة" }),
  },
  {
    name: "an article's deletion",
    prefix: `DELETE ${API_PATH}/articles/${ARTICLE_2}`,
    setup: (page) => menu(page, "خيارات «النشأة في القرية»", "حذف المقالة"),
    button: (page) => confirm(page, "حذف «النشأة في القرية»؟").getByRole("button", { name: "حذف المقالة" }),
  },
  {
    name: "the articles' order",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID}/articles/reorder`,
    setup: (page) => page.getByRole("button", { name: "نقل «الختم» لأسفل" }).click(),
    button: (page) => section(page, "articles").getByRole("button", { name: "حفظ الترتيب" }),
  },
  {
    name: "a gallery upload",
    prefix: `POST ${API_PATH}/${ENTRY_ID}/gallery`,
    setup: async (page) => {
      await page.getByRole("button", { name: "إضافة صورة" }).click();
      await dialog(page, "صورة جديدة").locator('input[type="file"]').setInputFiles({ name: "saif.png", mimeType: "image/png", buffer: PNG });
    },
    button: (page) => dialog(page, "صورة جديدة").getByRole("button", { name: "رفع الصورة" }),
  },
  {
    name: "a caption's save",
    prefix: `PATCH ${API_PATH}/gallery/g1`,
    setup: async (page) => {
      await page.getByRole("button", { name: "تعديل وصف الصورة 1" }).click();
      await dialog(page, "وصف الصورة 1").getByLabel("الوصف").fill("وصف جديد");
    },
    button: (page) => dialog(page, "وصف الصورة 1").getByRole("button", { name: "حفظ الوصف" }),
  },
  {
    name: "a picture's deletion",
    prefix: `DELETE ${API_PATH}/gallery/g2`,
    setup: (page) => menu(page, "خيارات الصورة 2", "حذف الصورة"),
    button: (page) => confirm(page, "حذف الصورة 2؟").getByRole("button", { name: "حذف الصورة" }),
  },
  {
    name: "the gallery's order",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID}/gallery/reorder`,
    setup: (page) => page.getByRole("button", { name: "نقل الصورة 1 لأسفل" }).click(),
    button: (page) => section(page, "gallery").getByRole("button", { name: "حفظ الترتيب" }),
  },
  {
    name: "a new relationship",
    prefix: `POST ${API_PATH}/relationships`,
    setup: async (page) => {
      await page.getByRole("button", { name: "إضافة علاقة" }).click();
      const sheet = dialog(page, "علاقة جديدة");
      await sheet.getByLabel("ابحث عن مدخل").fill("ليلى");
      await sheet.getByRole("button", { name: /ليلى/ }).click();
      await sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("صديق");
      await sheet.getByLabel(/^«ليلى» بالنسبة إلى/).fill("صديقة");
    },
    button: (page) => dialog(page, "علاقة جديدة").getByRole("button", { name: "إضافة العلاقة" }),
  },
  {
    name: "a relationship's save",
    prefix: `PATCH ${API_PATH}/relationships/rel-1`,
    setup: async (page) => {
      await menu(page, "خيارات العلاقة مع «الساحرة نوار»", "تعديل العلاقة");
      await dialog(page, "العلاقة مع «الساحرة نوار»").getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/).fill("تلميذها");
    },
    button: (page) => dialog(page, "العلاقة مع «الساحرة نوار»").getByRole("button", { name: "حفظ العلاقة" }),
  },
  {
    name: "a relationship's deletion",
    prefix: `DELETE ${API_PATH}/relationships/rel-1`,
    setup: (page) => menu(page, "خيارات العلاقة مع «الساحرة نوار»", "حذف العلاقة"),
    button: (page) => confirm(page, "حذف العلاقة مع «الساحرة نوار»؟").getByRole("button", { name: "حذف العلاقة" }),
  },
  {
    name: "the entry's deletion",
    prefix: `DELETE ${API_PATH}/${ENTRY_ID}`,
    setup: (page) => page.getByRole("button", { name: "حذف المدخل" }).click(),
    button: (page) => confirm(page, "حذف «سيف بن الحدّاد»؟").getByRole("button", { name: "حذف المدخل" }),
  },
];

test.describe("a double press sends one request", () => {
  test.use(contextOptions(VARIANTS[2]));

  for (const press of PRESSES) {
    test(press.name, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page);
      await press.setup(page);
      state.gate = editorGate();
      await press.button(page).dblclick();
      await page.waitForTimeout(600);
      expect(writesOf(state, press.prefix), "held back: one request").toHaveLength(1);
      const gate = state.gate;
      state.gate = null;
      gate.release();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      expect(writesOf(state, press.prefix), "after it answered: still one").toHaveLength(1);
      expectClean(guard);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Unsaved changes ask before leaving: by a link, Back and a reload.

test.describe("unsaved changes ask before leaving (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a link and Back ask; «متابعة التعديل» keeps the edits, «تجاهل» leaves; undone, Back leaves at once", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, ENTRY);
    await page.getByRole("link", { name: "تعديل المدخل" }).click();
    await field(page, "details", "الوصف المختصر").fill("وصف لم يُحفظ");
    await page.getByRole("link", { name: "عرض المدخل" }).click();
    const ask = confirm(page, "تجاهل التعديلات؟");
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(page).toHaveURL(new RegExp(`${EDIT()}$`));
    await expect(field(page, "details", "الوصف المختصر")).toHaveValue("وصف لم يُحفظ");
    await page.goBack();
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(field(page, "details", "الوصف المختصر")).toHaveValue("وصف لم يُحفظ");
    await page.goBack();
    await ask.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(new RegExp(`${ENTRY}$`));

    await page.getByRole("link", { name: "تعديل المدخل" }).click();
    await field(page, "details", "الوصف المختصر").fill("مؤقت");
    await page.getByRole("button", { name: "تراجع عن التعديلات" }).click();
    await page.waitForTimeout(200);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${ENTRY}$`));
    await expect(ask).toHaveCount(0);
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("an unsaved article, an unsaved order, an unsaved attribute ask too; a reload gets the browser's question", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page);
    const ask = confirm(page, "تجاهل التعديلات؟");
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    await typeArticle(page, dialog(page, "مقالة جديدة"), "مسودة");
    await page.goBack();
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(dialog(page, "مقالة جديدة").getByRole("textbox", { name: "نص المقالة" })).toContainText("مسودة");
    await page.keyboard.press("Escape");
    await confirm(page, "تجاهل ما كتبته؟").getByRole("button", { name: "تجاهل" }).click();

    await page.getByRole("button", { name: "نقل «الختم» لأسفل" }).click();
    await page.getByRole("link", { name: "عرض المدخل" }).click();
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "متابعة التعديل" }).click();
    await section(page, "articles").getByRole("button", { name: "تراجع", exact: true }).click();
    await field(page, "attributes", "العمر").fill("21");
    const question = new Promise((resolve) =>
      page.once("dialog", async (event) => {
        resolve(event.type());
        await event.dismiss();
      })
    );
    page.evaluate(() => window.location.reload()).catch(() => {});
    expect(await question).toBe("beforeunload");
    await expect(field(page, "attributes", "العمر")).toHaveValue("21");
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard and C11 reduced motion.

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a sheet and a confirm keep the focus inside and give it back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page);
    const add = page.getByRole("button", { name: "مقالة جديدة" });
    await add.focus();
    await page.keyboard.press("Enter");
    const sheet = dialog(page, "مقالة جديدة");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByLabel("عنوان المقالة (اختياري)")).toBeFocused();
    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page))?.inDialog, "Tab stays in the sheet").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(add).toBeFocused();

    const trigger = page.getByRole("button", { name: "خيارات «الختم»" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "تعديل المقالة" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const ask = confirm(page, "حذف «الختم»؟");
    await expect(ask.getByRole("button", { name: "إلغاء" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect((await focused(page))?.inDialog).toBe(true);
    await page.keyboard.press("Escape");
    await expect(ask).toBeHidden();
    await expect(trigger).toBeFocused();

    // The relationship sheet from the keyboard: the search first, then the picked entry's first field.
    await page.getByRole("button", { name: "إضافة علاقة" }).focus();
    await page.keyboard.press("Enter");
    const relation = dialog(page, "علاقة جديدة");
    await expect(relation.getByLabel("ابحث عن مدخل")).toBeFocused();
    await page.keyboard.type("ليلى");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(relation.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/)).toBeFocused();
    expectClean(guard);
  });
});

test.describe("reduced motion (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the sheets and confirms open without sliding", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { reducedMotion: "reduce" });
    await open(page);
    const longest = () =>
      page.evaluate(() => Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0)));
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    await expect(dialog(page, "مقالة جديدة")).toBeVisible();
    expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "حذف المدخل" }).click();
    await expect(confirm(page, "حذف «سيف بن الحدّاد»؟")).toBeVisible();
    expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
    expectClean(guard);
  });
});
