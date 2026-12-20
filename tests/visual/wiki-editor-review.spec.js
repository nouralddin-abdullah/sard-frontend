// Phase 5C's independent review, kept as regression tests (docs/design/page-inventory.md Phase 5C): what the review
// measured (double presses against a held-back API, text kept while a save is on its way or fails, the relationship
// read-back, the corrective write, focus after deletes, HTML that never runs), now asserted as fixed, plus the review
// round's fixes (the section's icon with a move, the caption sheet's «السابقة» / «التالية», a long single value, line
// breaks counted as the API counts them, a section never made while the sections can't be read, and the API after
// backend #98, whose relationships say which entry they were made from). Every write is mocked (fixtures/wiki.js).
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { solidPng } from "./fixtures/studio.js";
import { ENTRY_ID, NOVEL, THIN_ID, wikiApi, wikiState } from "./fixtures/wiki.js";
import {
  VARIANTS,
  contextOptions,
  expectClean,
  expectNoHorizontalScroll,
  expectOneH1,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

const TOKEN = "sard-auth-token";
const API = "https://api-sareed.runasp.net";
const API_PATH = `/api/novels/${NOVEL.id}/entities`;
const WIKI = `/novel/${NOVEL.id}/wikipedia`;
const EDIT = (id = ENTRY_ID) => `${WIKI}/${id}/edit`;
const idOf = (n) => `1e2f3a4b-5c6d-4e7f-8a9b-${String(n).padStart(12, "0")}`;
const SALEM = idOf(3);
const MURAD = idOf(4);
const DELETED_ID = idOf(99);
const ARTICLE_1 = "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b61";
const ARTICLE_2 = "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b62";
const PNG = solidPng(40, 30);

const relations = () => [
  { id: "rel-1", source: ENTRY_ID, target: THIN_ID, relationType: "custom", label: "تلميذ", reverseLabel: "تعرف سرّه", description: "" },
  { id: "rel-3", source: ENTRY_ID, target: MURAD, relationType: "custom", label: "مطارَد", reverseLabel: "عدوّه", description: "" },
  { id: "rel-4", source: ENTRY_ID, target: DELETED_ID, relationType: "custom", label: "صديق", reverseLabel: "صديق", description: "" },
  { id: "rel-2", source: SALEM, target: ENTRY_ID, relationType: "custom", label: "الأب الذي ربّاه", reverseLabel: "ابن", description: "" },
];

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** A gate that lets every write through `ms` after it was set. */
const heldGate = (ms = 800) => ({ promise: new Promise((resolve) => setTimeout(resolve, ms)) });

const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = wikiState({ author: true, relations: relations(), ...overrides });
  await wikiApi(page, state);
  return { guard, state };
};

const open = async (page, path = EDIT()) => {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const writes = (state, prefix) => state.writes.filter((w) => w.startsWith(prefix));
const bodyOf = (write) => JSON.parse(write.split(" ").slice(2).join(" "));
const section = (page, id) => page.locator(`#${id}`);
const field = (page, sectionId, label) => section(page, sectionId).getByLabel(label, { exact: true });
const dialog = (page, name) => page.getByRole("dialog", { name });
const confirm = (page, name) => page.getByRole("alertdialog", { name });
const toast = (page, text) => page.locator("[data-sonner-toast]").filter({ hasText: text });
const discardQuestion = (page) => confirm(page, "تجاهل ما كتبته؟");
const menu = async (page, trigger, item) => {
  await page.getByRole("button", { name: trigger }).click();
  await page.getByRole("menuitem", { name: item }).click();
};
const typeArticle = async (page, sheet, text) => {
  await sheet.getByRole("textbox", { name: "نص المقالة" }).click();
  await page.keyboard.type(text);
};
/** Two clicks in the same tick (before React re-renders): the hardest double press. */
const sameTickDouble = (locator) =>
  locator.evaluate((element) => {
    element.click();
    element.click();
  });
const stored = (state, id) => {
  const row = state.relations.find((item) => item.id === id);
  return { label: row.label, reverseLabel: row.reverseLabel };
};
const relationRow = (page, name) =>
  page.getByRole("list", { name: "علاقات المدخل" }).getByRole("listitem").filter({ hasText: name });
const thisIsField = (sheet) => sheet.getByLabel(/^«سيف بن الحدّاد» بالنسبة إلى/);
const otherIsField = (sheet, other) => sheet.getByLabel(new RegExp(`^«${other}» بالنسبة إلى`));
const active = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    return {
      tag: element.tagName.toLowerCase(),
      row: element.getAttribute("data-row-focus"),
      name: (element.getAttribute("aria-label") || element.textContent || "").trim(),
    };
  });

/** The relationship's PATCHes, with `refusals` (1-based) answered with a server error. */
const countPatches = async (page, id, refusals = []) => {
  const seen = { count: 0 };
  await page.route(`${API}/api/novels/${NOVEL.id}/entities/relationships/${id}`, async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    seen.count += 1;
    if (refusals.includes(seen.count)) {
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ code: "ServerError", message: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل." }),
      });
    }
    return route.fallback();
  });
  return seen;
};

const PRESSES = [
  { name: "details", prefix: `PATCH ${API_PATH}/${ENTRY_ID} `, setup: (p) => field(p, "details", "الدور").fill("الوريث"), button: (p) => p.getByRole("button", { name: "حفظ التفاصيل" }) },
  {
    name: "picture",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID} `,
    setup: (p) => section(p, "details").locator('input[type="file"]').setInputFiles({ name: "s.png", mimeType: "image/png", buffer: PNG }),
    button: (p) => p.getByRole("button", { name: "حفظ التفاصيل" }),
  },
  {
    name: "new section (create + move)",
    prefix: `POST ${API_PATH} `,
    setup: async (p) => {
      await field(p, "details", "القسم").selectOption({ label: "قسم جديد…" });
      await field(p, "details", "اسم القسم الجديد").fill("قسم المراجعة");
    },
    button: (p) => p.getByRole("button", { name: "حفظ التفاصيل" }),
    also: `PATCH ${API_PATH}/${ENTRY_ID} `,
  },
  { name: "attributes", prefix: `PATCH ${API_PATH}/${ENTRY_ID} `, setup: (p) => field(p, "attributes", "العمر").fill("21"), button: (p) => p.getByRole("button", { name: "حفظ السمات" }) },
  {
    name: "article add",
    prefix: `POST ${API_PATH}/${ENTRY_ID}/articles`,
    setup: async (p) => {
      await p.getByRole("button", { name: "مقالة جديدة" }).click();
      await typeArticle(p, dialog(p, "مقالة جديدة"), "نص");
    },
    button: (p) => dialog(p, "مقالة جديدة").getByRole("button", { name: "إضافة المقالة" }),
  },
  {
    name: "article update",
    prefix: `PATCH ${API_PATH}/articles/${ARTICLE_1}`,
    setup: async (p) => {
      await p.getByRole("button", { name: "تعديل «الختم»" }).click();
      await dialog(p, "تعديل «الختم»").getByLabel("عنوان المقالة (اختياري)").fill("الختم الملكي");
    },
    button: (p) => dialog(p, "تعديل «الختم»").getByRole("button", { name: "حفظ المقالة" }),
  },
  {
    name: "article delete",
    prefix: `DELETE ${API_PATH}/articles/${ARTICLE_2}`,
    setup: (p) => menu(p, "خيارات «النشأة في القرية»", "حذف المقالة"),
    button: (p) => confirm(p, "حذف «النشأة في القرية»؟").getByRole("button", { name: "حذف المقالة" }),
  },
  {
    name: "article order",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID}/articles/reorder`,
    setup: (p) => p.getByRole("button", { name: "نقل «الختم» لأسفل" }).click(),
    button: (p) => section(p, "articles").getByRole("button", { name: "حفظ الترتيب" }),
  },
  {
    name: "gallery add",
    prefix: `POST ${API_PATH}/${ENTRY_ID}/gallery`,
    setup: async (p) => {
      await p.getByRole("button", { name: "إضافة صورة" }).click();
      await dialog(p, "صورة جديدة").locator('input[type="file"]').setInputFiles({ name: "s.png", mimeType: "image/png", buffer: PNG });
    },
    button: (p) => dialog(p, "صورة جديدة").getByRole("button", { name: "رفع الصورة" }),
  },
  {
    name: "caption",
    prefix: `PATCH ${API_PATH}/gallery/g1`,
    setup: async (p) => {
      await p.getByRole("button", { name: "تعديل وصف الصورة 1" }).click();
      await dialog(p, "وصف الصورة 1").getByLabel("الوصف").fill("وصف جديد");
    },
    button: (p) => dialog(p, "وصف الصورة 1").getByRole("button", { name: "حفظ الوصف" }),
  },
  {
    name: "gallery delete",
    prefix: `DELETE ${API_PATH}/gallery/g2`,
    setup: (p) => menu(p, "خيارات الصورة 2", "حذف الصورة"),
    button: (p) => confirm(p, "حذف الصورة 2؟").getByRole("button", { name: "حذف الصورة" }),
  },
  {
    name: "gallery order",
    prefix: `PATCH ${API_PATH}/${ENTRY_ID}/gallery/reorder`,
    setup: (p) => p.getByRole("button", { name: "نقل الصورة 1 لأسفل" }).click(),
    button: (p) => section(p, "gallery").getByRole("button", { name: "حفظ الترتيب" }),
  },
  {
    name: "relationship add",
    prefix: `POST ${API_PATH}/relationships`,
    setup: async (p) => {
      await p.getByRole("button", { name: "إضافة علاقة" }).click();
      const sheet = dialog(p, "علاقة جديدة");
      await sheet.getByLabel("ابحث عن مدخل").fill("ليلى");
      await sheet.getByRole("button", { name: /ليلى/ }).click();
      await thisIsField(sheet).fill("صديق");
      await otherIsField(sheet, "ليلى").fill("صديقة");
    },
    button: (p) => dialog(p, "علاقة جديدة").getByRole("button", { name: "إضافة العلاقة" }),
  },
  {
    name: "relationship edit (target side, sides unknown: write + swap)",
    prefix: `PATCH ${API_PATH}/relationships/rel-2`,
    expected: 2,
    setup: async (p) => {
      await menu(p, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
      await thisIsField(dialog(p, "العلاقة مع «سالم الحدّاد»")).fill("الابن الوحيد");
    },
    button: (p) => dialog(p, "العلاقة مع «سالم الحدّاد»").getByRole("button", { name: "حفظ العلاقة" }),
  },
  {
    name: "relationship edit (target side, the API says so: one write)",
    overrides: { sides: true },
    prefix: `PATCH ${API_PATH}/relationships/rel-2`,
    setup: async (p) => {
      await menu(p, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
      await thisIsField(dialog(p, "العلاقة مع «سالم الحدّاد»")).fill("الابن الوحيد");
    },
    button: (p) => dialog(p, "العلاقة مع «سالم الحدّاد»").getByRole("button", { name: "حفظ العلاقة" }),
  },
  {
    name: "relationship delete",
    prefix: `DELETE ${API_PATH}/relationships/rel-1`,
    setup: (p) => menu(p, "خيارات العلاقة مع «الساحرة نوار»", "حذف العلاقة"),
    button: (p) => confirm(p, "حذف العلاقة مع «الساحرة نوار»؟").getByRole("button", { name: "حذف العلاقة" }),
  },
  {
    name: "entry delete",
    prefix: `DELETE ${API_PATH}/${ENTRY_ID}`,
    setup: (p) => p.getByRole("button", { name: "حذف المدخل" }).click(),
    button: (p) => confirm(p, "حذف «سيف بن الحدّاد»؟").getByRole("button", { name: "حذف المدخل" }),
  },
];

test.describe("a double press sends one request, with the API held back 800 ms", () => {
  test.use(contextOptions(VARIANTS[2]));
  for (const press of PRESSES) {
    for (const how of ["dblclick", "same-tick"]) {
      test(`${press.name} (${how})`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { state } = await prepare(page, baseURL, press.overrides);
        await open(page);
        await press.setup(page);
        const before = writes(state, press.prefix).length;
        state.gate = heldGate(800);
        if (how === "dblclick") await press.button(page).dblclick();
        else await sameTickDouble(press.button(page));
        await page.waitForTimeout(400);
        expect(writes(state, press.prefix).length - before, "while held").toBe(1);
        await page.waitForTimeout(1200);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(300);
        expect(writes(state, press.prefix).length - before, "after").toBe(press.expected ?? 1);
        if (press.also) expect(writes(state, press.also)).toHaveLength(1);
      });
    }
  }

  test("two sections' saves pressed together: one write on its way at a time", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    await field(page, "details", "الدور").fill("الوريث");
    await field(page, "attributes", "العمر").fill("21");
    state.gate = heldGate(800);
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("button")];
      buttons.find((b) => b.textContent.includes("حفظ التفاصيل")).click();
      buttons.find((b) => b.textContent.includes("حفظ السمات")).click();
    });
    await page.waitForTimeout(400);
    expect(writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `)).toHaveLength(1);
    await page.waitForTimeout(1500);
    // The second press was refused (nothing sent), and her attribute change is still there, unsaved.
    expect(writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `)).toHaveLength(1);
    await expect(field(page, "attributes", "العمر")).toHaveValue("21");
    await expect(section(page, "attributes").getByText("لم يُحفظ")).toBeVisible();
  });
});

test.describe("what she typed is never lost", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("details: typing during a held save is kept and stays unsaved; other sections keep their edits", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    await field(page, "attributes", "العمر").fill("33");
    await field(page, "details", "الدور").fill("الوريث");
    state.gate = heldGate(800);
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await field(page, "details", "الدور").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(" الشرعي");
    await field(page, "details", "الوصف المختصر").fill("وصف كتبته أثناء الحفظ");
    await page.waitForTimeout(1500);
    await page.waitForLoadState("networkidle");
    await expect(field(page, "details", "الدور")).toHaveValue("الوريث الشرعي");
    await expect(field(page, "details", "الوصف المختصر")).toHaveValue("وصف كتبته أثناء الحفظ");
    await expect(section(page, "details").getByText("لم يُحفظ").first()).toBeVisible();
    await expect(field(page, "attributes", "العمر")).toHaveValue("33");
    const sent = writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('"Role":"الوريث"');
  });

  test("the article sheet: what she types while the save is on its way stays, unsaved, and the next save updates that article", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    const sheet = page.locator("dialog[open]");
    await typeArticle(page, sheet, "الفقرة الأولى");
    state.gate = heldGate(1500);
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await page.waitForTimeout(150);
    await sheet.getByRole("textbox", { name: "نص المقالة" }).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" وجملة كتبتها أثناء الحفظ");
    await expect(toast(page, "أُضيفت المقالة")).toBeVisible({ timeout: 5000 });
    await page.waitForLoadState("networkidle");
    const posts = writes(state, `POST ${API_PATH}/${ENTRY_ID}/articles`);
    expect(posts).toHaveLength(1);
    expect(bodyOf(posts[0]).content).toBe("<p>الفقرة الأولى</p>");
    // The sheet stays open with her sentence, says it isn't saved yet, and the page is still unsaved.
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("status")).toContainText("ما كتبته بعد ذلك باقٍ هنا ولم يُحفظ بعد");
    await expect(sheet.getByRole("textbox", { name: "نص المقالة" })).toContainText("وجملة كتبتها أثناء الحفظ");
    await screenshot(page, "wiki-editor-review-article-typed-during-save-1440", { fullPage: false });
    await sheet.getByRole("button", { name: "إغلاق" }).click();
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(sheet).toBeVisible();
    // Saved again: the article just added is updated, not added twice.
    const created = state.entries[0].articles.find((article) => ![ARTICLE_1, ARTICLE_2].includes(article.id));
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    await expect(sheet).toBeHidden();
    expect(writes(state, `POST ${API_PATH}/${ENTRY_ID}/articles`)).toHaveLength(1);
    const patches = writes(state, `PATCH ${API_PATH}/articles/${created.id}`);
    expect(patches).toHaveLength(1);
    expect(bodyOf(patches[0]).content).toContain("وجملة كتبتها أثناء الحفظ");
  });

  test("a relationship's sheet can't be closed while its save is on its way; the failure keeps her text", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["relationshipEdit"]) });
    await open(page);
    await menu(page, "خيارات العلاقة مع «الساحرة نوار»", "تعديل العلاقة");
    const sheet = dialog(page, "العلاقة مع «الساحرة نوار»");
    await thisIsField(sheet).fill("تلميذها المخلص");
    state.gate = heldGate(1200);
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await page.waitForTimeout(150);
    await expect(sheet.getByRole("button", { name: "إغلاق" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("alert")).toContainText("حدث خطأ غير متوقع", { timeout: 5000 });
    await expect(thisIsField(sheet)).toHaveValue("تلميذها المخلص");
    await screenshot(page, "wiki-editor-review-relationship-failed-1440", { fullPage: false });
    // Closing now asks; «متابعة الكتابة» brings it back as she left it.
    await sheet.getByRole("button", { name: "إغلاق" }).click();
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(thisIsField(sheet)).toHaveValue("تلميذها المخلص");
  });

  test("the article sheet can't be closed while its save is on its way; the failure keeps her text", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["article"]) });
    await open(page);
    await page.getByRole("button", { name: "مقالة جديدة" }).click();
    const sheet = dialog(page, "مقالة جديدة");
    await typeArticle(page, sheet, "نص طويل كتبته");
    state.gate = heldGate(1200);
    await sheet.getByRole("button", { name: "إضافة المقالة" }).click();
    await page.waitForTimeout(150);
    await expect(sheet.getByRole("button", { name: "إغلاق" })).toBeDisabled();
    await expect(sheet.getByRole("alert")).toBeVisible({ timeout: 5000 });
    await expect(sheet.getByRole("textbox", { name: "نص المقالة" })).toContainText("نص طويل كتبته");
  });

  test("Escape in the caption, attribute, picture and relationship sheets asks before her text goes", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page);

    // The caption: kept, then thrown away.
    await page.getByRole("button", { name: "تعديل وصف الصورة 1" }).click();
    const caption = dialog(page, "وصف الصورة 1");
    await caption.getByLabel("الوصف").fill("وصف طويل كتبته للصورة ولم أحفظه بعد");
    await page.keyboard.press("Escape");
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(caption.getByLabel("الوصف")).toHaveValue("وصف طويل كتبته للصورة ولم أحفظه بعد");
    await page.keyboard.press("Escape");
    await discardQuestion(page).getByRole("button", { name: "تجاهل", exact: true }).click();
    await expect(caption).toBeHidden();
    await page.getByRole("button", { name: "تعديل وصف الصورة 1" }).click();
    await expect(caption.getByLabel("الوصف")).toHaveValue("سيف في ورشة الحدّاد");
    await page.keyboard.press("Escape");
    await expect(caption).toBeHidden();
    await expect(discardQuestion(page)).toBeHidden();

    // A new attribute.
    await page.getByRole("button", { name: "إضافة سمة" }).click();
    const attribute = dialog(page, "سمة جديدة");
    await attribute.getByLabel("اسم السمة").fill("المهنة");
    await attribute.getByLabel("القيمة").fill("حدّاد");
    await page.keyboard.press("Escape");
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(attribute.getByLabel("اسم السمة")).toHaveValue("المهنة");
    await attribute.getByRole("button", { name: "إغلاق" }).click();
    await discardQuestion(page).getByRole("button", { name: "تجاهل", exact: true }).click();
    await page.getByRole("button", { name: "إضافة سمة" }).click();
    await expect(attribute.getByLabel("اسم السمة")).toHaveValue("");
    await page.keyboard.press("Escape");

    // A picture.
    await page.getByRole("button", { name: "إضافة صورة" }).click();
    const upload = dialog(page, "صورة جديدة");
    await upload.locator('input[type="file"]').setInputFiles({ name: "s.png", mimeType: "image/png", buffer: PNG });
    await page.keyboard.press("Escape");
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(upload.getByRole("img", { name: "معاينة الصورة المختارة" })).toBeVisible();
    await page.keyboard.press("Escape");
    await discardQuestion(page).getByRole("button", { name: "تجاهل", exact: true }).click();

    // A new relationship.
    await page.getByRole("button", { name: "إضافة علاقة" }).click();
    const add = dialog(page, "علاقة جديدة");
    await add.getByLabel("ابحث عن مدخل").fill("ليلى");
    await add.getByRole("button", { name: /ليلى/ }).click();
    await thisIsField(add).fill("صديق");
    await page.keyboard.press("Escape");
    await expect(discardQuestion(page)).toBeVisible();
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(thisIsField(add)).toHaveValue("صديق");
  });

  test("the add-attribute sheet with typed text: Back asks first", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await page.goto(`${WIKI}/${ENTRY_ID}`);
    await page.waitForLoadState("networkidle");
    await open(page);
    await page.getByRole("button", { name: "إضافة سمة" }).click();
    const attribute = dialog(page, "سمة جديدة");
    await attribute.getByLabel("اسم السمة").fill("المهنة");
    await attribute.getByLabel("القيمة").fill("حدّاد");
    await page.goBack();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(decodeURIComponent(EDIT()));
  });

  test("a new attribute changed while its save is on its way stays one attribute, unsaved", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "إضافة سمة" }).click();
    const attribute = dialog(page, "سمة جديدة");
    await attribute.getByLabel("اسم السمة").fill("المهنة");
    await attribute.getByLabel("القيمة").fill("حدّاد");
    await attribute.getByRole("button", { name: "إضافة", exact: true }).click();
    state.gate = heldGate(1200);
    await page.getByRole("button", { name: "حفظ السمات" }).click();
    await page.waitForTimeout(300);
    await field(page, "attributes", "المهنة").focus();
    await page.keyboard.press("End");
    await page.keyboard.type(" ماهر");
    await page.waitForTimeout(2000);
    await page.waitForLoadState("networkidle");
    await expect(section(page, "attributes").getByLabel("المهنة", { exact: true })).toHaveCount(1);
    await expect(field(page, "attributes", "المهنة")).toHaveValue("حدّاد ماهر");
    await expect(section(page, "attributes").getByText("لم يُحفظ")).toBeVisible();
    await screenshot(page, "wiki-editor-review-attribute-typed-during-save-1440", { locator: section(page, "attributes") });
    await page.getByRole("button", { name: "حفظ السمات" }).click();
    await expect.poll(() => writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `).length).toBe(2);
    const second = writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `)[1];
    expect(second).toContain("حدّاد ماهر");
    await expect(section(page, "attributes").getByText("للمدخل سمة بهذا الاسم")).toHaveCount(0);
  });
});

test.describe("a relationship's labels, before the API says which side (backend #98)", () => {
  test.use(contextOptions(VARIANTS[2]));

  const editSalem = async (page) => {
    await menu(page, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
    const sheet = dialog(page, "العلاقة مع «سالم الحدّاد»");
    await thisIsField(sheet).fill("الابن الوحيد");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    return sheet;
  };
  const RIGHT = { label: "الأب الذي ربّاه", reverseLabel: "الابن الوحيد" };
  const BACKWARDS = { label: "الابن الوحيد", reverseLabel: "الأب الذي ربّاه" };

  test("the corrective write refused once: written again by itself", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    const patches = await countPatches(page, "rel-2", [2]);
    const sheet = await editSalem(page);
    await expect(toast(page, "حُفظت العلاقة")).toBeVisible({ timeout: 8000 });
    await expect(sheet).toBeHidden();
    expect(patches.count).toBe(3);
    expect(stored(state, "rel-2")).toEqual(RIGHT);
    await expect(relationRow(page, "سالم الحدّاد")).toContainText("سيف بن الحدّاد: الابن الوحيد");
  });

  test("refused twice: the sheet stays with the error, asks before she leaves it, and a second save puts it right", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    const patches = await countPatches(page, "rel-2", [2, 3]);
    const sheet = await editSalem(page);
    await expect(sheet.getByRole("alert")).toContainText("حُفظت العلاقة معكوسة، وتعذّر تصحيحها", { timeout: 8000 });
    expect(stored(state, "rel-2")).toEqual(BACKWARDS);
    await sheet.getByRole("button", { name: "إغلاق" }).click();
    const question = confirm(page, "ترك العلاقة معكوسة؟");
    await expect(question).toBeVisible();
    await settle(page);
    await screenshot(page, "wiki-editor-review-relationship-reversed-question-1440", { fullPage: false });
    await question.getByRole("button", { name: "متابعة المحاولة" }).click();
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect(sheet).toBeHidden();
    // The side is known now: one write, the right way round.
    expect(patches.count).toBe(4);
    expect(stored(state, "rel-2")).toEqual(RIGHT);
  });

  test("refused twice and left: the row says it reads backwards, and «تصحيح» puts it right", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    const patches = await countPatches(page, "rel-2", [2, 3]);
    const sheet = await editSalem(page);
    await expect(sheet.getByRole("alert")).toBeVisible({ timeout: 8000 });
    await sheet.getByRole("button", { name: "إغلاق" }).click();
    await confirm(page, "ترك العلاقة معكوسة؟").getByRole("button", { name: "تركها معكوسة" }).click();
    await expect(sheet).toBeHidden();
    const row = relationRow(page, "سالم الحدّاد");
    await expect(row).toContainText("تظهر هذه العلاقة معكوسة في صفحتي المدخلين لأن تصحيحها تعذّر.");
    await settle(page);
    await screenshot(page, "wiki-editor-review-relationship-reversed-row-1440", { locator: section(page, "relationships") });
    await row.getByRole("button", { name: "تصحيح العلاقة مع «سالم الحدّاد»" }).click();
    await expect(toast(page, "حُفظت العلاقة")).toBeVisible();
    await expect(row).not.toContainText("تظهر هذه العلاقة معكوسة");
    expect(patches.count).toBe(4);
    expect(stored(state, "rel-2")).toEqual(RIGHT);
  });

  test("the entry can't be read after the save: nothing more is written, and the sheet says the labels weren't checked", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    let patches = 0;
    await page.route(`${API}/api/novels/${NOVEL.id}/entities/relationships/rel-1`, async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      patches += 1;
      // Every read of the entry fails from the first save on.
      state.fail.add("entry");
      return route.fallback();
    });
    await menu(page, "خيارات العلاقة مع «الساحرة نوار»", "تعديل العلاقة");
    const sheet = dialog(page, "العلاقة مع «الساحرة نوار»");
    // She swaps the two labels herself (fixing labels the old editor stored backwards).
    await thisIsField(sheet).fill("تعرف سرّه");
    await otherIsField(sheet, "الساحرة نوار").fill("تلميذ");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect(sheet.getByRole("status")).toContainText("تعذّر التحقق من اتجاهها", { timeout: 10000 });
    await page.waitForTimeout(500);
    expect(patches).toBe(1);
    expect(stored(state, "rel-1")).toEqual({ label: "تعرف سرّه", reverseLabel: "تلميذ" });
    // Saved: closing doesn't ask.
    await sheet.getByRole("button", { name: "إغلاق" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("alertdialog")).toBeHidden();
  });
});

test.describe("the API that says which side (backend #98)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("an edit from the target's side is one write; entries linked twice can be saved and linked again", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const linked = [...relations(), { id: "rel-5", source: THIN_ID, target: ENTRY_ID, relationType: "custom", label: "معلّمة", reverseLabel: "تلميذ", description: "" }];
    const { state, guard } = await prepare(page, baseURL, { sides: true, relations: linked });
    await open(page);
    // No warning about two links with one entry: such an API saves them.
    await expect(section(page, "relationships").getByText("لهذا المدخل أكثر من علاقة")).toHaveCount(0);
    await menu(page, "خيارات العلاقة مع «سالم الحدّاد»", "تعديل العلاقة");
    const sheet = dialog(page, "العلاقة مع «سالم الحدّاد»");
    await thisIsField(sheet).fill("الابن الوحيد");
    await sheet.getByRole("button", { name: "حفظ العلاقة" }).click();
    await expect(sheet).toBeHidden();
    expect(writes(state, `PATCH ${API_PATH}/relationships/rel-2`)).toHaveLength(1);
    expect(stored(state, "rel-2")).toEqual({ label: "الأب الذي ربّاه", reverseLabel: "الابن الوحيد" });
    // The details save.
    await field(page, "details", "الدور").fill("الوريث");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(toast(page, "حُفظت التفاصيل")).toBeVisible();
    // An entry already linked can be picked again.
    await page.getByRole("button", { name: "إضافة علاقة" }).click();
    const add = dialog(page, "علاقة جديدة");
    await add.getByLabel("ابحث عن مدخل").fill("نوار");
    const pick = add.getByRole("button", { name: /الساحرة نوار/ });
    await expect(pick).toBeEnabled();
    await expect(pick).not.toContainText("مرتبط بهذا المدخل");
    expectClean(guard);
  });
});

test.describe("focus after deletes and moves (keyboard)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("deleting an article, a picture or a relationship sends the focus to the next row (or the previous one)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page);
    const results = {};
    for (const [key, trigger, item, confirmName, button] of [
      ["article", "خيارات «النشأة في القرية»", "حذف المقالة", "حذف «النشأة في القرية»؟", "حذف المقالة"],
      ["picture", "خيارات الصورة 2", "حذف الصورة", "حذف الصورة 2؟", "حذف الصورة"],
      ["relationship", "خيارات العلاقة مع «الساحرة نوار»", "حذف العلاقة", "حذف العلاقة مع «الساحرة نوار»؟", "حذف العلاقة"],
    ]) {
      await page.getByRole("button", { name: trigger }).focus();
      await page.keyboard.press("Enter");
      await page.getByRole("menuitem", { name: item }).focus();
      await page.keyboard.press("Enter");
      await expect(confirm(page, confirmName)).toBeVisible();
      await confirm(page, confirmName).getByRole("button", { name: button }).focus();
      await page.keyboard.press("Enter");
      await expect(confirm(page, confirmName)).toBeHidden();
      await page.waitForTimeout(600);
      results[key] = await active(page);
    }
    // The last article went: the one before it. Picture 2 went: the next (now picture 2). «الساحرة نوار» went: the next.
    expect(results.article).toMatchObject({ row: ARTICLE_1, name: "تعديل «الختم»" });
    expect(results.picture).toMatchObject({ row: "g3", name: "تعديل وصف الصورة 2" });
    expect(results.relationship).toMatchObject({ tag: "a", row: "rel-3" });
  });

});

for (const variant of [VARIANTS[0], VARIANTS[2]]) {
  test.describe(`a move button (${variant.name})`, () => {
    test.use(contextOptions(variant));
    test("keeps the focus on the moved row", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      await prepare(page, baseURL);
      await open(page);
      await page.getByRole("button", { name: "نقل الصورة 1 لأسفل" }).click();
      await expect.poll(() => active(page)).toMatchObject({ name: expect.stringContaining("الصورة") });
      await page.getByRole("button", { name: "نقل «الختم» لأسفل" }).click();
      await expect.poll(() => active(page)).toMatchObject({ name: expect.stringContaining("«الختم»") });
    });
  });
}

test.describe("the review round's other fixes", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("an article saved after it was deleted elsewhere: «إضافة كمقالة جديدة» keeps her text", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "تعديل «النشأة في القرية»" }).click();
    const sheet = dialog(page, "تعديل «النشأة في القرية»");
    await typeArticle(page, sheet, " إضافة");
    // Deleted from another tab meanwhile.
    state.entries[0].articles = state.entries[0].articles.filter((article) => article.id !== ARTICLE_2);
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    const alert = sheet.getByRole("alert");
    await expect(alert).toContainText("حُذفت هذه المقالة من مكان آخر");
    await settle(page);
    await screenshot(page, "wiki-editor-review-article-gone-1440", { fullPage: false });
    await alert.getByRole("button", { name: "إضافة كمقالة جديدة" }).click();
    await expect(toast(page, "أُضيفت المقالة")).toBeVisible();
    await expect(sheet).toBeHidden();
    const posts = writes(state, `POST ${API_PATH}/${ENTRY_ID}/articles`);
    expect(posts).toHaveLength(1);
    expect(bodyOf(posts[0]).title).toBe("النشأة في القرية");
    expect(bodyOf(posts[0]).content).toContain("إضافة");
  });

  test("the header's section pill shows the section's icon, not the entry's own", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = wikiState({ author: true, relations: relations() });
    state.entries[0].icon = "sparkles";
    await preparePage(page, baseURL);
    await wikiApi(page, state);
    await open(page);
    const pill = page.locator("main header").getByText("شخصيات", { exact: true }).locator("..");
    await expect(pill.locator("svg.lucide-users")).toHaveCount(1);
    await expect(pill.locator("svg.lucide-sparkles")).toHaveCount(0);
  });

  test("no new section is made while the wiki's sections can't be read", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { fail: new Set(["sections"]) });
    await open(page);
    await field(page, "details", "القسم").selectOption({ label: "قسم جديد…" });
    await field(page, "details", "اسم القسم الجديد").fill("شخصيات");
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await expect(section(page, "details").getByRole("alert")).toContainText("تعذّر تحميل أقسام الموسوعة", { timeout: 10000 });
    expect(writes(state, `POST ${API_PATH} `)).toHaveLength(0);
    expect(writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `)).toHaveLength(0);
  });

  test("the caption sheet goes to the previous and next pictures, asking before typed text goes", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page);
    await page.getByRole("button", { name: "تعديل وصف الصورة 1" }).click();
    await expect(dialog(page, "وصف الصورة 1")).toBeVisible();
    await settle(page);
    await screenshot(page, "wiki-editor-review-caption-sheet-1440", { fullPage: false });
    await dialog(page, "وصف الصورة 1").getByRole("button", { name: "التالية" }).click();
    const second = dialog(page, "وصف الصورة 2");
    await expect(second.getByLabel("الوصف")).toHaveValue("الختم على كفّه الأيمن ليلة النار");
    await second.getByLabel("الوصف").fill("وصف جديد لم يُحفظ");
    await second.getByRole("button", { name: "السابقة" }).click();
    await expect(discardQuestion(page)).toContainText("وسيضيع إن انتقلت إلى الصورة 1");
    await discardQuestion(page).getByRole("button", { name: "متابعة الكتابة" }).click();
    await expect(second.getByLabel("الوصف")).toHaveValue("وصف جديد لم يُحفظ");
    await second.getByRole("button", { name: "السابقة" }).click();
    await discardQuestion(page).getByRole("button", { name: "تجاهل", exact: true }).click();
    await expect(dialog(page, "وصف الصورة 1").getByLabel("الوصف")).toHaveValue("سيف في ورشة الحدّاد");
    // From the first, «السابقة» goes round to the last.
    await dialog(page, "وصف الصورة 1").getByRole("button", { name: "السابقة" }).click();
    await expect(dialog(page, "وصف الصورة 5")).toBeVisible();
  });

  test("a description's line breaks count as two, as the API counts them", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page);
    const text = `${"و".repeat(2498)}\n\n${"و".repeat(2500)}`;
    await field(page, "details", "الوصف").fill(text);
    await expect(section(page, "details").getByText("5002/5000")).toBeVisible();
    await expect(section(page, "details").getByText("النص أطول من 5000 حرف")).toBeVisible();
    await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
    await page.waitForTimeout(400);
    expect(writes(state, `PATCH ${API_PATH}/${ENTRY_ID} `)).toHaveLength(0);
  });
});

test.describe("a long single value at 390", () => {
  for (const variant of [VARIANTS[0], VARIANTS[1]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));
      test("wraps and grows instead of being cut off; Enter adds no line break", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        await prepare(page, baseURL);
        await open(page);
        const long = field(page, "attributes", "اللقب في القرية");
        const size = await long.evaluate((element) => ({ height: element.offsetHeight, scroll: element.scrollWidth, client: element.clientWidth }));
        expect(size.height).toBeGreaterThan(70);
        expect(size.scroll).toBeLessThanOrEqual(size.client);
        const short = await field(page, "attributes", "العمر").evaluate((element) => element.offsetHeight);
        expect(short).toBe(56);
        await field(page, "attributes", "العمر").focus();
        await page.keyboard.press("End");
        await page.keyboard.press("Enter");
        await page.keyboard.type("1");
        await expect(field(page, "attributes", "العمر")).toHaveValue("201");
        expect(await smallTargets(page, { root: "#attributes" })).toEqual([]);
        await settle(page);
        await screenshot(page, `wiki-editor-review-long-value-${variant.name}`, { locator: long.locator("xpath=ancestor::li[1]"), margin: 16 });
      });
    });
  }
});

test.describe("HTML never runs", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("names, attributes, captions, labels and article HTML", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const evil = (n) => `<img src=x onerror="window.__xss=(window.__xss||[]).concat(${n})">`;
    const state = wikiState({ author: true, relations: relations() });
    const entry = state.entries[0];
    entry.name = `سيف ${evil(1)}`;
    entry.role = evil(2);
    entry.attributes = { [`مفتاح ${evil(3)}`]: `قيمة ${evil(4)}`, قائمة: [evil(5), "عنصر"], عميق: { a: evil(6) } };
    entry.galleryImages[0].caption = `وصف ${evil(7)}`;
    entry.articles[0].title = `عنوان ${evil(8)}`;
    entry.articles[0].content = `<p>نص <span class="noto-sans-arabic-extrabold evil-class" style="position:fixed;inset:0" onclick="window.__xss=9">ثقيل</span> ${evil(10)}<a href="javascript:window.__xss=11">رابط</a><script>window.__xss=12</script></p><iframe src="javascript:window.__xss=13"></iframe>`;
    state.relations[0].label = `تلميذ ${evil(14)}`;
    state.entries[1].name = `نوار ${evil(15)}`;
    await preparePage(page, baseURL);
    await wikiApi(page, state);
    await open(page);
    await page.getByRole("button", { name: /^تعديل «عنوان/ }).click();
    const sheet = page.locator("dialog[open]");
    await sheet.getByRole("radio", { name: "معاينة" }).click();
    await expect(sheet.locator("[data-entry-prose]")).toContainText("ثقيل");
    await sheet.locator("[data-entry-prose] a").first().click({ timeout: 2000 }).catch(() => null);
    await sheet.getByRole("radio", { name: "كتابة" }).click();
    await typeArticle(page, sheet, " زيادة");
    await sheet.getByRole("button", { name: "حفظ المقالة" }).click();
    await expect(sheet).toBeHidden();
    const sent = state.writes.find((w) => w.startsWith(`PATCH ${API_PATH}/articles/`));
    expect(sent).not.toMatch(/onerror|onclick|javascript:|<script|<iframe|evil-class|style=/);
    expect(await page.evaluate(() => window.__xss ?? null)).toBeNull();
  });
});

test.describe("fresh screenshots", () => {
  for (const variant of VARIANTS) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));
      test("failures, questions and sheets", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { state } = await prepare(page, baseURL, { refuse: new Set(["patchServer"]) });
        await open(page);
        await settle(page);
        await screenshot(page, `wiki-editor-review-header-${variant.name}`, { locator: page.locator("main header") });
        // A failed details save.
        await field(page, "details", "الدور").fill("الوريث");
        await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
        await expect(section(page, "details").getByRole("alert")).toBeVisible();
        // An emptied role: said in words that stay true after backend #98.
        await field(page, "details", "الدور").fill("");
        await page.getByRole("button", { name: "حفظ التفاصيل" }).click();
        await expect(section(page, "details").getByText("إفراغ هذا الحقل غير متاح في المحرّر حاليًا.", { exact: false })).toBeVisible();
        await settle(page);
        await screenshot(page, `wiki-editor-review-details-${variant.name}`, { locator: section(page, "details") });
        // The caption sheet with «السابقة» / «التالية».
        await page.getByRole("button", { name: "تعديل وصف الصورة 2" }).click();
        await expect(dialog(page, "وصف الصورة 2")).toBeVisible();
        if (variant.width < 600) expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
        await settle(page);
        await screenshot(page, `wiki-editor-review-caption-sheet-${variant.name}`, { fullPage: false });
        await dialog(page, "وصف الصورة 2").getByLabel("الوصف").fill("وصف لم يُحفظ");
        await page.keyboard.press("Escape");
        await expect(discardQuestion(page)).toBeVisible();
        await settle(page);
        await screenshot(page, `wiki-editor-review-discard-${variant.name}`, { fullPage: false });
        await discardQuestion(page).getByRole("button", { name: "تجاهل", exact: true }).click();
        // The attributes (a long single value wraps) and the relationships.
        await settle(page);
        await screenshot(page, `wiki-editor-review-attributes-section-${variant.name}`, { locator: section(page, "attributes") });
        await screenshot(page, `wiki-editor-review-relationships-${variant.name}`, { locator: section(page, "relationships") });
        await expectNoHorizontalScroll(page);
        await expectOneH1(page);
        if (variant.width < 600) expect(await smallTargets(page, { root: "main" })).toEqual([]);
        expect(state.writes.length).toBeGreaterThan(0);
      });
    });
  }
});
