import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { HIDDEN_ID, WORK_ID, solidPng, studioApi, studioState } from "./fixtures/studio.js";
import {
  CREATED_ID,
  DRAFT_ID,
  HIDDEN_DRAFT_ID,
  LONG_ID,
  MESSAGES,
  MISSING_CHAPTER_ID,
  PUBLISHED_ID,
  SCHEDULED_ID,
  UPLOADED_URL,
  chapterEditorApi,
  editorState,
  sentWrites,
} from "./fixtures/chapter-editor.js";
import {
  VARIANTS,
  animationsDone,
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

// Phase 5B, the chapter editor (docs/design/page-inventory.md §5.0 and "Phase 5B"): /dashboard/works/:id/chapters/new
// and …/chapters/:chapterId/edit. C4 screenshots of each state in four variants (plus 768 and 1024), C5 a clean console
// (the refusals' own 4xx/5xx lines aside), C7 one h1 per state, C8 real links, C12 touch targets. The behaviour (saves,
// publish, schedule, delete, pictures, conflicts, the leave guard, the keyboard, reduced motion) is in the sections
// below, against mocks (fixtures/chapter-editor.js answers every write and records it).

const TOKEN = "sard-auth-token";
const EDIT = (chapterId, workId = WORK_ID) => `/dashboard/works/${workId}/chapters/${chapterId}/edit`;
const NEW = (workId = WORK_ID) => `/dashboard/works/${workId}/chapters/new`;

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** The harness's guard, the studio's fixtures and the editor's over them; returns { guard, state, studio }. */
const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const studio = await studioApi(page, studioState());
  const state = await chapterEditorApi(page, editorState(overrides));
  return { guard, state, studio };
};

/** Console and page errors, but for the browser's own line about a refusal the test asked for (its status). */
const expectClean = ({ errors, network }, statuses = []) => {
  const pattern = statuses.length ? new RegExp(`status of (${statuses.join("|")})`) : null;
  expect(errors.filter((error) => !pattern || !pattern.test(error)), "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

const open = async (page, path, ready) => {
  await page.goto(path);
  await expect(ready ?? page.locator("main h1")).toBeAttached({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const text = (page) => page.locator(".ProseMirror");

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12: every state, in the four variants.

const STATES = [
  { name: "new", path: NEW(), h1: "فصل جديد", ready: (page) => text(page) },
  { name: "published", path: EDIT(PUBLISHED_ID), h1: "تحرير الفصل", ready: (page) => text(page).locator("img") },
  { name: "draft", path: EDIT(DRAFT_ID), h1: "تحرير الفصل", ready: (page) => text(page) },
  { name: "scheduled", path: EDIT(SCHEDULED_ID), h1: "تحرير الفصل", ready: (page) => text(page) },
  { name: "long", path: EDIT(LONG_ID), h1: "تحرير الفصل", ready: (page) => text(page) },
  { name: "missing", path: EDIT(MISSING_CHAPTER_ID), h1: "الفصل غير موجود", statuses: [404] },
  {
    name: "load-error",
    path: EDIT(PUBLISHED_ID),
    h1: "تحرير الفصل",
    state: { refuse: new Set(["load"]) },
    statuses: [503],
    ready: (page) => page.getByRole("button", { name: "إعادة المحاولة" }),
  },
];

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`chapter editor at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const item of STATES) {
      test(`${item.name}: one h1, real links, no overflow, touch targets, clean console`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, item.state);
        await open(page, item.path, item.ready?.(page));
        await settle(page);
        await expectDocument(page, variant.theme);
        expect(await expectOneH1(page)).toBe(item.h1);
        await expectNoHorizontalScroll(page);
        expect(await badLinks(page), "links without a real href").toEqual([]);
        if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44").toEqual([]);
        await screenshot(page, `editor-${item.name}-${variant.name}`);
        await screenshot(page, `editor-${item.name}-${variant.name}-viewport`, { fullPage: false });
        expectClean(guard, item.statuses);
      });
    }
  });
}

// Where the layouts change (C4): 768 and 1024.
for (const width of [768, 1024]) {
  test.describe(`chapter editor at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: "dark" }));
    test("published", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `editor-published-${width}`, { fullPage: false });
      expectClean(guard);
    });
  });
}

// Loading: the skeleton in the shape of what comes, inside an aria-busy region, the h1 there already.
test.describe("loading", () => {
  for (const variant of [VARIANTS[0], VARIANTS[3]]) {
    test(`the editor while it loads (${variant.name})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext(contextOptions(variant));
      const page = await context.newPage();
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL, { slow: 4000 });
      await page.goto(EDIT(PUBLISHED_ID));
      await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
      expect(await expectOneH1(page)).toBe("تحرير الفصل");
      await screenshot(page, `editor-loading-${variant.name}`, { fullPage: false });
      expectClean(guard);
      await context.close();
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// The phase's own checks against mocks.

const toast = (page, words) => page.locator("[data-sonner-toast]").filter({ hasText: words });
const focusName = (page) => async () => (await focused(page))?.name;
const saveState = (page) => page.getByTestId("save-status");
const header = (page) => page.locator("main header");
const patches = (state) => state.writes.filter((write) => write.method === "PATCH" && !write.dryRun);
const dryRuns = (state) => state.writes.filter((write) => write.dryRun);
const PICTURE = solidPng(64, 40, [120, 90, 60]);

/**
 * Puts the caret at the end of the text's last paragraph holding `words`: a click in it, then the editor's own
 * selection at its end (ProseMirror reads a selection made in the DOM on the browser's selectionchange event, which it
 * can skip or get late; setting it through the editor is exact).
 */
const caretAtEnd = async (page, words) => {
  const paragraph = text(page).locator("p", { hasText: words }).last();
  await paragraph.click();
  await paragraph.evaluate((p) => {
    const editor = p.closest(".ProseMirror").editor;
    editor.commands.setTextSelection(editor.view.posAtDOM(p, p.childNodes.length));
  });
  const expected = await paragraph.textContent();
  await page.waitForFunction((value) => {
    const selection = document.querySelector(".ProseMirror")?.editor?.state.selection;
    return Boolean(selection?.empty && selection.$head.parent.textContent === value && selection.$head.parentOffset === selection.$head.parent.content.size);
  }, expected);
};

/** The editor's HTML as the page would send it (for assertions on what is in the editor). */
const editorHtml = (page) => page.evaluate(() => document.querySelector(".ProseMirror").editor.getHTML());

test.describe("the editor against mocks (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("a new chapter: «حفظ المسودة» sends one POST for a double press, then the page is the chapter's, the text kept", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 700 });
    await open(page, "/dashboard/works", page.locator("main h1"));
    await page.goto(NEW());
    await expect(text(page)).toBeVisible();
    await expect(saveState(page)).toHaveText("لم يُحفظ بعد");
    await page.getByLabel("عنوان الفصل").fill("الفصل السادس عشر: العودة");
    await text(page).click();
    await page.keyboard.type("عاد الأمير إلى القلعة في المساء.");
    await page.keyboard.press("Enter");
    await page.keyboard.type("ولم يكن أحد في انتظاره.");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");

    await page.getByRole("button", { name: "حفظ المسودة" }).dblclick();
    await expect(saveState(page)).toHaveText("جارٍ الحفظ…");
    // Typing while the chapter is on its way stays in the editor, and unsaved.
    await caretAtEnd(page, "ولم يكن أحد");
    await page.keyboard.type(" أبدًا");
    await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
    expect(sentWrites(state), "one request for a double press").toEqual([`POST /api/novel/${WORK_ID}/chapter`]);
    const body = state.writes[0].body;
    expect(body).toEqual({
      title: "الفصل السادس عشر: العودة",
      content: "<p>عاد الأمير إلى القلعة في المساء.</p><p>ولم يكن أحد في انتظاره.</p>",
      status: "Draft",
    });
    await expect(page).toHaveURL(new RegExp(`${EDIT(CREATED_ID)}$`));
    await expect(text(page)).toContainText("ولم يكن أحد في انتظاره. أبدًا");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    await expect(page.locator("main h1")).toHaveText("تحرير الفصل");

    // The next save is a PATCH of the created chapter with its revision; Back leaves for the page before /new.
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    expect(patches(state).map((write) => write.body)).toEqual([
      {
        title: "الفصل السادس عشر: العودة",
        content: "<p>عاد الأمير إلى القلعة في المساء.</p><p>ولم يكن أحد في انتظاره. أبدًا</p>",
        baseRevision: 1,
      },
    ]);
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    expectClean(guard);
  });

  test("a saved chapter: every kind loads unchanged; a save sends the text with its revision, one request for a double press", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 });
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    const loaded = await editorHtml(page);
    // Every kind, as format v1 writes it: marks, line breaks, center, consecutive quotes, a break, a picture.
    expect(loaded).toContain("<p>كان <strong>الليل</strong> طويلاً، و<em>الريح</em> تعوي خلف <u>الأبواب</u> المغلقة.</p>");
    expect(loaded).toContain("<p>قال الحارس: «لن يمرّ أحد الليلة»<br>ثم أغلق الباب <s>بالقفل القديم</s> بالسلسلة.</p>");
    expect(loaded).toContain('<p data-kind="center">يا ليلُ الصبُّ متى غدُهُ<br>أقيامُ الساعةِ موعدُهُ</p>');
    expect(loaded).toContain('<p data-kind="quote">عزيزي أحمد،</p><p data-kind="quote">');
    expect(loaded).toMatch(/<hr[^>]*>/);
    expect(loaded).toContain('<p data-kind="image"><img src="https://images.test/chapter-images/5a000000/map.webp">خريطة المدينة القديمة</p>');

    // Nothing changed: nothing is sent.
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(toast(page, "لم تغيّر شيئًا بعد")).toBeVisible();
    expect(state.writes).toEqual([]);

    await caretAtEnd(page, "في الصباح");
    await page.keyboard.type(" وقرأها.");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    await page.getByRole("button", { name: "حفظ التعديلات" }).dblclick();
    await expect(toast(page, "حُفظت التعديلات، ويقرؤها القرّاء الآن")).toBeVisible();
    expect(dryRuns(state), "one dry run").toHaveLength(1);
    expect(patches(state), "one save for a double press").toHaveLength(1);
    const body = patches(state)[0].body;
    expect(Object.keys(body).sort()).toEqual(["baseRevision", "content", "title"]);
    expect(body.baseRevision).toBe(7);
    expect(body.content).toBe(loaded.replace("بالسلسلة.</p>", "بالسلسلة.</p>").replace("مطوية كما يطوي الجنود أوامرهم.", "مطوية كما يطوي الجنود أوامرهم. وقرأها."));
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    // Ctrl+S saves too: with nothing new, it says so.
    await text(page).click();
    await page.keyboard.press("Control+s");
    await expect(toast(page, "لم تغيّر شيئًا بعد")).toHaveCount(1);
    expectClean(guard);
  });

  test("validation: a title over 50, an empty chapter and a text over 100,000 are refused here, in Arabic, nothing sent", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, NEW(), text(page));
    const title = page.getByLabel("عنوان الفصل");
    await title.fill("ع".repeat(51));
    await expect(page.getByText("يجب ألا يتجاوز عنوان الفصل 50 حرفًا")).toBeVisible();
    await expect(title).toHaveAttribute("aria-invalid", "true");
    await text(page).click();
    await page.keyboard.type("نص قصير.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "عنوان الفصل أطول من 50 حرفًا" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("نصّك باقٍ هنا كما هو.");
    await expect(title).toBeFocused();
    await screenshot(page, "editor-validation-title-1440", { fullPage: false });

    await title.fill("عنوان");
    await page.evaluate(() => document.querySelector(".ProseMirror").editor.commands.clearContent(true));
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "الفصل فارغ، اكتب نصه قبل أن تحفظه." })).toBeVisible();
    expect(state.writes).toEqual([]);

    // Over the limit: the counts say how much to cut, and the save is refused.
    await page.evaluate(() => {
      const words = "ب".repeat(99) + " ";
      document.querySelector(".ProseMirror").editor.commands.setContent(`<p>${words.repeat(1001)}</p>`, { emitUpdate: true });
    });
    await expect(page.getByTestId("chapter-characters")).toHaveText(/^تجاوزت الحد بـ/);
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "نص الفصل أطول من 100,000 حرف" })).toBeVisible();
    expect(state.writes).toEqual([]);
    await screenshot(page, "editor-validation-long-1440", { fullPage: false });
    expectClean(guard);
  });

  test("the server refuses or fails: its Arabic words, the text kept in the editor; a retry where it can help", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["textTooLong"]) });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" وثالث.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const refused = page.getByRole("alert").filter({ hasText: MESSAGES.textTooLong });
    await expect(refused).toBeVisible();
    await expect(refused).toContainText("لم يُحفظ الفصل");
    await expect(refused.getByRole("button", { name: "إعادة المحاولة" })).toHaveCount(0);
    await expect(text(page)).toContainText("سطر ثانٍ في المسودة. وثالث.");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    await screenshot(page, "editor-refused-1440", { fullPage: false });

    state.refuse = new Set(["server"]);
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const failed = page.getByRole("alert").filter({ hasText: MESSAGES.server });
    await expect(failed).toBeVisible();
    await expect(text(page)).toContainText("سطر ثانٍ في المسودة. وثالث.");
    // The banner stays under the toolbar however far she scrolls.
    await page.mouse.wheel(0, 2000);
    await expect(failed).toBeInViewport();
    await failed.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    expect(patches(state).at(-1).body.content).toContain("وثالث.");
    expectClean(guard, [400, 500]);
  });

  test("a conflict (409) saves nothing: «حمّل آخر نسخة» shows Sard's copy, hers kept aside; «استعادة نسختي» brings it back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["conflict"]) });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" نسختي أنا.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const dialog = page.getByRole("alertdialog", { name: "حُفظ هذا الفصل من مكان آخر" });
    await expect(dialog).toBeVisible();
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    // The dry run already meets the newer revision: nothing is saved.
    expect(dryRuns(state)).toHaveLength(1);
    expect(patches(state), "nothing saved").toEqual([]);
    await screenshot(page, "editor-conflict-1440", { fullPage: false });

    await dialog.getByRole("button", { name: "انسخ نصي" }).click();
    await expect(toast(page, "نُسخ نص الفصل")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("سطر ثانٍ في المسودة. نسختي أنا.");

    // Meanwhile the app saved the chapter: its copy is what loads.
    state.chapters[DRAFT_ID] = {
      ...state.chapters[DRAFT_ID],
      revision: 4,
      paragraphs: [{ id: "q0", orderIndex: 0, contentType: "text", content: "نسخة التطبيق الأحدث.", caption: null, commentsCount: 0 }],
    };
    await dialog.getByRole("button", { name: "حمّل آخر نسخة" }).click();
    await expect(dialog).toBeHidden();
    await expect(text(page)).toHaveText("نسخة التطبيق الأحدث.");
    const aside = page.getByRole("region", { name: "نسختك التي لم تُحفظ محفوظة جانبًا" });
    await expect(aside).toBeVisible();
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    await screenshot(page, "editor-conflict-loaded-1440", { fullPage: false });

    await aside.getByRole("button", { name: "استعادة نسختي" }).click();
    await expect(text(page)).toContainText("سطر ثانٍ في المسودة. نسختي أنا.");
    await expect(aside).toBeHidden();
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    // Saved now, on purpose, over the newer copy: with its revision.
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    expect(patches(state).at(-1).body.baseRevision).toBe(4);
    expectClean(guard, [409]);
  });

  test("a save that would delete readers' comments asks first, listing the paragraphs; «احفظ واحذف التعليقات» sends one save for a double press", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {
      delay: 600,
      dryRun: { paragraphsRemoved: 2, commentsDeleted: 5, removed: [{ paragraphId: "p0", commentsCount: 2 }, { paragraphId: "p7", commentsCount: 3 }] },
    });
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await caretAtEnd(page, "في الصباح");
    await page.keyboard.type(" ثم مزّقها.");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    const dialog = page.getByRole("alertdialog", { name: "ستُحذف 5 تعليقات عند الحفظ" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("«كان الليل طويلاً، والريح تعوي خلف الأبواب المغلقة.»");
    await expect(dialog).toContainText("3 تعليقات");
    await expect.poll(focusName(page)).toBe("عُد إلى التحرير");
    expect(patches(state)).toEqual([]);
    await screenshot(page, "editor-comments-warning-1440", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(patches(state)).toEqual([]);

    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await dialog.getByRole("button", { name: "احفظ واحذف التعليقات" }).dblclick();
    await expect(toast(page, "حُفظت التعديلات")).toBeVisible();
    expect(patches(state), "one save for a double press").toHaveLength(1);
    expect(dryRuns(state)).toHaveLength(2);
    expectClean(guard);
  });

  test("publishing a draft: the confirm (focus on «إلغاء», given back), one request for a double press, the status alone", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 });
    await open(page, EDIT(DRAFT_ID), text(page));
    const publish = header(page).getByRole("button", { name: "نشر", exact: true });
    await publish.click();
    const dialog = page.getByRole("alertdialog", { name: "نشر الفصل؟" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("يصل الفصل إلى قرّاء الرواية فور نشره");
    await expect.poll(focusName(page)).toBe("إلغاء");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect.poll(focusName(page)).toBe("نشر");
    expect(state.writes).toEqual([]);

    await publish.click();
    await screenshot(page, "editor-publish-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "نشر", exact: true }).dblclick();
    await expect(toast(page, "نُشر الفصل")).toBeVisible();
    expect(patches(state).map((write) => write.body), "one request: the status alone").toEqual([{ status: "Published" }]);
    expect(dryRuns(state)).toEqual([]);
    await expect(header(page).getByText("منشور", { exact: true })).toBeVisible();
    await expect(header(page).getByRole("button", { name: "حفظ التعديلات" })).toBeVisible();
    expectClean(guard);
  });

  test("a hidden novel's draft: the confirm says readers won't see it until the novel is published", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, EDIT(HIDDEN_DRAFT_ID, HIDDEN_ID), text(page));
    await header(page).getByRole("button", { name: "نشر", exact: true }).click();
    await expect(page.getByRole("alertdialog", { name: "نشر الفصل؟" })).toContainText("الرواية مخفية");
    expectClean(guard);
  });

  test("unpublishing: «⋮», the confirm, one request for a double press, the status alone (her unsaved text stays)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 });
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await caretAtEnd(page, "في الصباح");
    await page.keyboard.type(" لم يُحفظ.");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "إلغاء النشر" }).click();
    const dialog = page.getByRole("alertdialog", { name: "إلغاء نشر الفصل؟" });
    await expect(dialog).toContainText("تعديلاتك التي لم تُحفظ تبقى في المحرر.");
    await dialog.getByRole("button", { name: "إلغاء النشر" }).dblclick();
    await expect(toast(page, "أصبح الفصل مسودة")).toBeVisible();
    expect(patches(state).map((write) => write.body)).toEqual([{ status: "Draft" }]);
    await expect(header(page).getByText("مسودة", { exact: true })).toBeVisible();
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    await expect(text(page)).toContainText("لم يُحفظ.");
    expectClean(guard);
  });

  test("scheduling a draft: the sheet, a past time refused, one request for a double press; then «إزالة الموعد»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 });
    await open(page, EDIT(DRAFT_ID), text(page));
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "جدولة النشر" }).click();
    const sheet = page.getByRole("dialog", { name: "جدولة النشر" });
    await expect(sheet).toBeVisible();
    const field = sheet.getByLabel("يوم النشر وساعته");
    await expect(field).toBeFocused();
    await screenshot(page, "editor-schedule-1440", { fullPage: false });
    await field.fill("2020-01-01T10:00");
    await sheet.getByRole("button", { name: "جدولة", exact: true }).click();
    await expect(sheet.getByText("حان هذا الموعد أو مضى. اختر موعدًا قادمًا.")).toBeVisible();
    expect(state.writes).toEqual([]);

    const when = new Date(Date.now() + 3 * 24 * 3600e3);
    when.setHours(21, 0, 0, 0);
    const local = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}T21:00`;
    await field.fill(local);
    await sheet.getByRole("button", { name: "جدولة", exact: true }).dblclick();
    await expect(toast(page, "سيُنشر الفصل")).toBeVisible();
    expect(patches(state).map((write) => write.body), "one request, the time alone").toEqual([{ publishAt: when.toISOString() }]);
    await expect(sheet).toBeHidden();
    await expect(header(page).getByText("مجدول", { exact: true })).toBeVisible();
    await expect(header(page).getByText(/^يُنشر /)).toBeVisible();
    await expect(header(page).getByRole("button", { name: "نشر الآن" })).toBeVisible();

    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "إزالة الموعد" }).click();
    await expect(toast(page, "أُزيل موعد النشر، وبقي الفصل مسودة")).toBeVisible();
    expect(patches(state).at(-1).body).toEqual({ publishAt: null });
    await expect(header(page).getByText("مسودة", { exact: true })).toBeVisible();
    expectClean(guard);
  });

  test("a scheduled draft: «حفظ» keeps its time (no status, no schedule sent)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, EDIT(SCHEDULED_ID), text(page));
    await caretAtEnd(page, "فصل مجدول");
    await page.keyboard.type(" وأكثر.");
    await header(page).getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(toast(page, "حُفظ الفصل، وبقي موعده")).toBeVisible();
    expect(Object.keys(patches(state)[0].body).sort()).toEqual(["baseRevision", "content", "title"]);
    expectClean(guard);
  });

  test("deleting: «⋮», the confirm, one request for a double press, then the novel's page", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 });
    await open(page, EDIT(DRAFT_ID), text(page));
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    const dialog = page.getByRole("alertdialog", { name: "حذف «الفصل الرابع عشر (مسودة)» نهائيًا؟" });
    await expect(dialog).toBeVisible();
    await expect.poll(focusName(page)).toBe("إلغاء");
    await page.keyboard.press("Escape");
    await expect.poll(focusName(page)).toBe("خيارات الفصل");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await screenshot(page, "editor-delete-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "حذف" }).dblclick();
    await expect(toast(page, "حُذف الفصل")).toBeVisible();
    expect(sentWrites(state), "one request for a double press").toEqual([`DELETE /api/novel/${WORK_ID}/chapter/${DRAFT_ID}`]);
    await expect(page).toHaveURL(new RegExp(`/dashboard/works/${WORK_ID}/edit$`));
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    expectClean(guard);
  });

  test("a picture: picked, uploaded once for a double press (held back), inserted at the caret, captioned and saved", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 800 });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "مسودة لم تُنشر");
    const choosers = [];
    page.on("filechooser", (chooser) => choosers.push(chooser));
    const tool = page.getByRole("button", { name: "إضافة صورة" });
    await tool.dblclick();
    await expect.poll(() => choosers.length).toBeGreaterThan(0);
    // Even if both clicks opened a chooser and both got a file, only one upload goes while one is on its way.
    for (const chooser of choosers) await chooser.setFiles({ name: "art.png", mimeType: "image/png", buffer: PICTURE });
    await expect(tool).toHaveAttribute("aria-busy", "true");
    await expect(text(page).locator(`img[src="${UPLOADED_URL}"]`)).toBeVisible();
    expect(sentWrites(state), "one upload").toEqual([`POST /api/novel/${WORK_ID}/chapter-images`]);
    await text(page).locator(".sard-chapter-image").getByLabel("التعليق التوضيحي للصورة").fill("رسم البطلة");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    const content = patches(state)[0].body.content;
    expect(content).toContain(`<p>مسودة لم تُنشر بعد: بداية الفصل الرابع عشر.</p><p data-kind="image"><img src="${UPLOADED_URL}">رسم البطلة</p><p>سطر ثانٍ في المسودة.</p>`);
    await screenshot(page, "editor-picture-1440", { fullPage: false });

    // A refused upload says why, in the API's words.
    state.refuse = new Set(["upload"]);
    state.delay = 0;
    await caretAtEnd(page, "سطر ثانٍ");
    await page.locator('input[type="file"][accept*="image/webp"]').setInputFiles({ name: "x.png", mimeType: "image/png", buffer: PICTURE });
    await expect(toast(page, MESSAGES.pictureFormat)).toBeVisible();
    expectClean(guard, [400]);
  });

  test("deleted elsewhere: the save says so, her text stays, and the next save makes it a new chapter", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["gone"]) });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" باقٍ.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "حُذف هذا الفصل من مكان آخر" })).toBeVisible();
    await expect(text(page)).toContainText("سطر ثانٍ في المسودة. باقٍ.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
    expect(sentWrites(state).at(-1)).toBe(`POST /api/novel/${WORK_ID}/chapter`);
    await expect(page).toHaveURL(new RegExp(`${EDIT(CREATED_ID)}$`));
    await expect(text(page)).toContainText("سطر ثانٍ في المسودة. باقٍ.");
    expectClean(guard, [404]);
  });

  test("italic and bold look as the reader shows them: the reading font, 700, the slant with its room", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    const style = (locator) =>
      locator.evaluate((element) => {
        const css = getComputedStyle(element);
        return {
          family: css.fontFamily.split(",")[0].replace(/"/g, "").trim(),
          size: css.fontSize,
          weight: css.fontWeight,
          fontStyle: css.fontStyle,
          start: css.marginInlineStart,
          end: css.marginInlineEnd,
        };
      });
    const em = await style(text(page).locator("em").first());
    const strong = await style(text(page).locator("strong").first());
    const paragraph = await style(text(page).locator("p").first());
    expect(paragraph).toMatchObject({ family: "Noto Naskh Arabic", size: "20px", weight: "400" });
    expect(strong).toMatchObject({ family: "Noto Naskh Arabic", weight: "700" });
    expect(em).toMatchObject({ fontStyle: "italic", start: "5px", end: "2.4px" });
    const lineHeight = await text(page).evaluate((element) => getComputedStyle(element).lineHeight);
    expect(lineHeight).toBe("38px");
    // The reader's own values (pages/novel/reader/reader.css, its defaults: Naskh 20/1.9; tests/chapter-formatting.spec.js
    // renders it): the same font, weight, slant and room around the italic.
    await screenshot(page, "editor-marks-1440", { locator: text(page).locator("p").first(), margin: 16 });
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Unsaved changes ask before leaving: a link, Back, a reload.

test.describe("leaving with unsaved changes (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a link and Back ask; «متابعة التعديل» keeps the text; «تجاهل» leaves; saved, Back leaves at once", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, `/dashboard/works/${WORK_ID}/edit`);
    await page.goto(EDIT(DRAFT_ID));
    await expect(text(page)).toBeVisible();
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" لم يُحفظ بعد.");
    const dialog = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });

    await page.getByRole("navigation", { name: "مسار التنقل" }).getByRole("link", { name: "ظل الأمير" }).click();
    await expect(dialog).toBeVisible();
    await screenshot(page, "editor-leave-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${EDIT(DRAFT_ID)}$`));
    await expect(text(page)).toContainText("لم يُحفظ بعد.");

    await page.goBack();
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${EDIT(DRAFT_ID)}$`));
    await dialog.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(text(page)).toContainText("لم يُحفظ بعد.");

    // Saved: Back leaves without asking.
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    await page.waitForTimeout(200);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/dashboard/works/${WORK_ID}/edit$`));
    await expect(dialog).toHaveCount(0);

    // Dirty again, the studio link: «تجاهل» follows it.
    await page.goForward();
    await expect(text(page)).toBeVisible();
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" مرة أخرى.");
    await page.locator('[data-shell="header"]').getByRole("link", { name: "استوديو الكتابة" }).click();
    await dialog.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    expectClean(guard);
  });

  test("a reload asks too (the browser's own prompt); dismissed, the text stays", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" قبل إعادة التحميل.");
    const prompts = [];
    page.on("dialog", (dialog) => {
      prompts.push(dialog.type());
      dialog.dismiss();
    });
    await page.reload({ timeout: 3000 }).catch(() => {});
    await expect.poll(() => prompts).toEqual(["beforeunload"]);
    await expect(text(page)).toContainText("قبل إعادة التحميل.");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10: the keyboard. The toolbar is one Tab stop with arrows (in RTL the left arrow goes to the next tool), Alt+F10
// reaches it from the text and Escape goes back; the shortcuts; the dialogs trap focus and give it back.

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the toolbar, the shortcuts, Ctrl+S, and a confirm that traps focus and gives it back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");

    // Alt+F10: from the text to the toolbar; the arrows move (left is next in RTL); Escape goes back to the text.
    await page.keyboard.press("Alt+F10");
    await expect.poll(focusName(page)).toBe("تراجع");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(focusName(page)).toBe("إعادة");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(focusName(page)).toBe("عريض");
    await page.keyboard.press("End");
    await expect.poll(focusName(page)).toBe("إضافة صورة");
    await page.keyboard.press("ArrowRight");
    await expect.poll(focusName(page)).toBe("فاصل بين مشهدين");
    await page.keyboard.press("Home");
    await expect.poll(focusName(page)).toBe("تراجع");
    // One Tab stop: Tab goes on to «حفظ» at the row's end.
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toBe("حفظ");
    await page.keyboard.press("Shift+Tab");
    await expect.poll(focusName(page)).toBe("تراجع");
    await screenshot(page, "editor-toolbar-focus-1440", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(text(page)).toBeFocused();

    // Shortcuts: a new paragraph, centered with Ctrl+Shift+E, bold with Ctrl+B; the toolbar's «مائل» with Enter.
    await page.keyboard.press("Enter");
    await page.keyboard.press("Control+Shift+E");
    await page.keyboard.press("Control+b");
    await page.keyboard.type("سطر عريض");
    await page.keyboard.press("Alt+F10");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(focusName(page)).toBe("مائل");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "مائل" })).toHaveAttribute("aria-pressed", "true");
    await expect(text(page)).toBeFocused();
    await page.keyboard.type(" ومائل");
    const html = await editorHtml(page);
    expect(html).toContain('<p data-kind="center"><strong>سطر عريض<em> ومائل</em></strong></p>');
    await expect(page.getByRole("button", { name: "عريض" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "فقرة في الوسط" })).toHaveAttribute("aria-pressed", "true");

    // Ctrl+S saves (from the text and from the title).
    await page.keyboard.press("Control+s");
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    expect(patches(state)).toHaveLength(1);
    await page.getByLabel("عنوان الفصل").press("End");
    await page.keyboard.type("!");
    await page.keyboard.press("Control+s");
    await expect.poll(() => patches(state).length).toBe(2);
    expect(patches(state)[1].body.title).toBe("الفصل الرابع عشر (مسودة)!");

    // The publish confirm: focus on «إلغاء», Tab stays inside, Escape gives it back to «نشر».
    const publish = header(page).getByRole("button", { name: "نشر", exact: true });
    await publish.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("alertdialog", { name: "نشر الفصل؟" });
    await expect(dialog).toBeVisible();
    await expect.poll(focusName(page)).toBe("إلغاء");
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page))?.inDialog, "focus stays in the dialog").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect.poll(focusName(page)).toBe("نشر");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion. The dialogs and sheets appear without sliding; nothing animates longer than 1ms.

test.describe("reduced motion", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test(`the confirm and the schedule sheet appear without sliding (${variant.name})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext(contextOptions(variant));
      const page = await context.newPage();
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL, {}, { reducedMotion: "reduce" });
      await open(page, EDIT(DRAFT_ID), text(page));
      const longest = () =>
        page.evaluate(() => Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0)));
      const transitions = () =>
        page.evaluate(() =>
          [...document.querySelectorAll("dialog[open], dialog[open] *, [data-editor-toolbar] *")]
            .map((element) => getComputedStyle(element).transitionDuration.split(",").map((value) => parseFloat(value) * 1000))
            .flat()
            .filter((ms) => ms > 1)
        );
      await header(page).getByRole("button", { name: "نشر", exact: true }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
      expect(await transitions(), "no transition longer than 1ms").toEqual([]);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "خيارات الفصل" }).click();
      await page.getByRole("menuitem", { name: "جدولة النشر" }).click();
      await expect(page.getByRole("dialog", { name: "جدولة النشر" })).toBeVisible();
      expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
      expect(await transitions(), "no transition longer than 1ms").toEqual([]);
      expectClean(guard);
      await context.close();
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// A phone (390): the toolbar sticks to the top as she writes; «⋮» is an action sheet; the sheets and dialogs.

test.describe("a phone (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("the toolbar sticks; «⋮» is an action sheet; the schedule sheet, the confirm and a failure fit", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, EDIT(LONG_ID), text(page));
    await expect(page.getByTestId("chapter-characters")).toHaveText(/^يتبقّى /);
    const toolbar = page.locator("[data-editor-toolbar]");
    await page.mouse.wheel(0, 3000);
    await expect.poll(async () => Math.round((await toolbar.boundingBox()).y)).toBe(0);
    await screenshot(page, "editor-long-scrolled-390", { fullPage: false });
    // The tools scroll sideways: the last one comes into view.
    await page.getByRole("button", { name: "إضافة صورة" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "إضافة صورة" })).toBeInViewport();
    await screenshot(page, "editor-toolbar-scrolled-390", { locator: toolbar });

    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    const sheet = page.getByRole("dialog", { name: "خيارات الفصل" });
    await expect(sheet).toBeVisible();
    await animationsDone(sheet);
    await screenshot(page, "editor-menu-390", { fullPage: false });
    await sheet.getByRole("menuitem", { name: "إلغاء النشر" }).click();
    const confirm = page.getByRole("alertdialog", { name: "إلغاء نشر الفصل؟" });
    await expect(confirm).toBeVisible();
    await animationsDone(confirm);
    await screenshot(page, "editor-unpublish-confirm-390", { fullPage: false });
    expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(confirm).toBeHidden();

    state.refuse = new Set(["server"]);
    await caretAtEnd(page, "مشى الأمير");
    await page.keyboard.type(" ثم عاد.");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: MESSAGES.server })).toBeInViewport();
    await screenshot(page, "editor-failed-390", { fullPage: false });
    expectClean(guard, [500]);
  });

  test("a draft's schedule sheet and publish confirm", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("dialog", { name: "خيارات الفصل" }).getByRole("menuitem", { name: "جدولة النشر" }).click();
    const sheet = page.getByRole("dialog", { name: "جدولة النشر" });
    await expect(sheet).toBeVisible();
    await animationsDone(sheet);
    await screenshot(page, "editor-schedule-390", { fullPage: false });
    expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
    await sheet.getByRole("button", { name: "إلغاء" }).click();
    await expect(sheet).toBeHidden();
    await header(page).getByRole("button", { name: "نشر", exact: true }).click();
    const confirm = page.getByRole("alertdialog", { name: "نشر الفصل؟" });
    await animationsDone(confirm);
    await screenshot(page, "editor-publish-confirm-390", { fullPage: false });
    expectClean(guard);
  });
});
