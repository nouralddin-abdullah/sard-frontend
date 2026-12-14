import { expect, test } from "@playwright/test";
import { setSession } from "../visual/fixtures/api.js";
import { WORK_ID, solidPng, studioApi, studioState } from "../visual/fixtures/studio.js";
import {
  CREATED_ID,
  DRAFT_ID,
  LONG_ID,
  PUBLISHED_ID,
  SCHEDULED_ID,
  UPLOADED_URL,
  chapterEditorApi,
  editorState,
  sentWrites,
} from "../visual/fixtures/chapter-editor.js";
import { VARIANTS, contextOptions, preparePage, screenshot, settle } from "../visual/harness.js";

// The independent review's checks of the chapter editor (Phase 5B), kept as regression tests: the revision after a
// write without her text (F1), pictures added while another uploads (F2), a caption being typed (F3), a schedule its
// chapter's own schedule overtook (F4), a selected picture and a drop (F5), mixed clipboards (F6), plain text and
// tables (F7), the phone's failure banner (F9), the double presses, the history around a new chapter, the format's
// round trip. Mocks only (fixtures/chapter-editor.js answers every write; the harness guard blocks the rest).
const EDIT = (chapterId, workId = WORK_ID) => `/dashboard/works/${workId}/chapters/${chapterId}/edit`;
const NEW = (workId = WORK_ID) => `/dashboard/works/${workId}/chapters/new`;
const text = (page) => page.locator(".ProseMirror");
const toast = (page, words) => page.locator("[data-sonner-toast]").filter({ hasText: words });
const saveState = (page) => page.getByTestId("save-status");
const patches = (state) => state.writes.filter((write) => write.method === "PATCH" && !write.dryRun);
const dryRuns = (state) => state.writes.filter((write) => write.dryRun);
const PICTURE = solidPng(64, 40, [120, 90, 60]);

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
};
const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const studio = await studioApi(page, studioState());
  const state = await chapterEditorApi(page, editorState(overrides));
  return { guard, state, studio };
};
const open = async (page, path, ready) => {
  await page.goto(path);
  await expect(ready ?? page.locator("main h1")).toBeAttached({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};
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
const editorHtml = (page) => page.evaluate(() => document.querySelector(".ProseMirror").editor.getHTML());

/** Simulates a save from the app or another tab: the chapter on "Sard" gets new text and a new revision. */
const savedElsewhere = (state, id, words) => {
  const chapter = state.chapters[id];
  chapter.revision += 1;
  chapter.paragraphs = [{ id: "elsewhere", orderIndex: 0, contentType: "text", content: words, caption: null, commentsCount: 0 }];
};

test.describe("R1 status-only writes and the revision (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R1a dirty text, saved elsewhere, then «إلغاء النشر»: does the next save still meet the 409?", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await caretAtEnd(page, "في الصباح");
    await page.keyboard.type(" نص الويب.");
    // The phone saves new text meanwhile: revision 7 -> 8.
    savedElsewhere(state, PUBLISHED_ID, "نص الهاتف الذي حُفظ للتو.");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "إلغاء النشر" }).click();
    await page.getByRole("alertdialog", { name: "إلغاء نشر الفصل؟" }).getByRole("button", { name: "إلغاء النشر" }).click();
    await expect(toast(page, "أصبح الفصل مسودة")).toBeVisible();
    await page.waitForLoadState("networkidle");
    // Now she saves her text.
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await page.waitForTimeout(1500);
    const conflict = await page.getByRole("alertdialog").filter({ hasText: "آخر نسخة" }).count();
    const result = {
      writes: state.writes.map((w) => ({ m: w.method, dry: w.dryRun, body: { ...w.body, content: w.body?.content ? "<…>" : undefined } })),
      conflictShown: conflict > 0,
      serverText: state.chapters[PUBLISHED_ID].paragraphs.map((p) => p.content).join(" | ").slice(0, 80),
      serverRevision: state.chapters[PUBLISHED_ID].revision,
    };
    console.log("R1a", JSON.stringify(result));
    await screenshot(page, "R1a-after-save", { fullPage: false });
    // The phone's text must not be overwritten without the conflict.
    expect(result.conflictShown, "the save from the older copy meets the 409").toBe(true);
  });

  test("R1b clean, saved elsewhere, then «نشر» (status alone): the newer copy is loaded and said; an edit then keeps it", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    savedElsewhere(state, DRAFT_ID, "نص الهاتف الأحدث.");
    await page.getByRole("button", { name: "نشر", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "نشر", exact: true }).click();
    await expect(toast(page, "نُشر الفصل")).toBeVisible();
    // Her copy had nothing unsaved: the phone's text replaces it on the page, and she is told.
    await expect(toast(page, "حُدّث الفصل بآخر نسخة محفوظة على سرد")).toBeVisible();
    await expect(text(page)).toHaveText("نص الهاتف الأحدث.");
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    await caretAtEnd(page, "نص الهاتف");
    await page.keyboard.type(" تعديل.");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(toast(page, "حُفظت التعديلات")).toBeVisible();
    const result = {
      writes: state.writes.map((w) => ({ m: w.method, dry: w.dryRun, keys: Object.keys(w.body ?? {}), base: w.body?.baseRevision })),
      sent: patches(state).at(-1).body.content,
    };
    console.log("R1b", JSON.stringify(result));
    // The save went from the phone's copy (revision 4), so nothing of the phone's text is lost.
    expect(patches(state).at(-1).body.baseRevision).toBe(4);
    expect(result.sent).toBe("<p>نص الهاتف الأحدث. تعديل.</p>");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test("R1c a schedule set on a clean draft saved elsewhere: the newer copy is loaded; with unsaved text it waits for the 409", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(SCHEDULED_ID), text(page));
    // Dirty first: «إزالة الموعد» (a time alone) must not let her older copy overwrite the phone's text.
    await caretAtEnd(page, "فصل مجدول");
    await page.keyboard.type(" نص الويب.");
    savedElsewhere(state, SCHEDULED_ID, "نص الهاتف للفصل المجدول.");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "إزالة الموعد" }).click();
    await expect(toast(page, "أُزيل موعد النشر")).toBeVisible();
    await expect(text(page)).toContainText("نص الويب.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(page.getByRole("alertdialog", { name: "حُفظ هذا الفصل من مكان آخر" })).toBeVisible();
    expect(state.chapters[SCHEDULED_ID].paragraphs[0].content).toBe("نص الهاتف للفصل المجدول.");
    expect(patches(state).map((w) => w.body)).toEqual([{ publishAt: null }]);
  });
});

test.describe("R2 pictures (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R2 a picture pasted while another uploads waits its turn (said), and both are uploaded and inserted", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 1500 });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "مسودة لم تُنشر");
    await page.locator('input[type="file"][accept*="image/webp"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PICTURE });
    await expect(page.getByRole("button", { name: "إضافة صورة" })).toHaveAttribute("aria-busy", "true");
    // A second picture pasted (as a file) while the first is on its way.
    await text(page).evaluate((element, bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], "b.png", { type: "image/png" }));
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, [...PICTURE]);
    await expect(toast(page, "تُرفع هذه الصورة بعد اكتمال رفع التي قبلها.")).toBeVisible();
    await expect(text(page).locator(`img[src="${UPLOADED_URL}"]`)).toHaveCount(2, { timeout: 8000 });
    const result = { uploads: sentWrites(state).length, images: await text(page).locator("img").count() };
    console.log("R2", JSON.stringify(result));
    expect(result.uploads, "both uploaded, one after the other").toBe(2);
    await expect(page.getByRole("button", { name: "إضافة صورة" })).not.toHaveAttribute("aria-busy", "true");
  });

  test("R2b mixed clipboard (HTML text + an image file, as Office apps put): what is kept?", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await text(page).evaluate((element, bytes) => {
      const data = new DataTransfer();
      data.setData("text/html", "<p>فقرة منسوخة من وورد</p>");
      data.setData("text/plain", "فقرة منسوخة من وورد");
      data.items.add(new File([new Uint8Array(bytes)], "image.png", { type: "image/png" }));
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, [...PICTURE]);
    await expect(text(page).locator(`img[src="${UPLOADED_URL}"]`)).toHaveCount(1);
    const result = { hasText: (await text(page).textContent()).includes("فقرة منسوخة"), uploads: sentWrites(state) };
    console.log("R2b", JSON.stringify(result));
    expect(result.hasText, "the words are pasted too").toBe(true);
    expect(result.uploads).toEqual([`POST /api/novel/${WORK_ID}/chapter-images`]);
    // The picture went up from its file: no note about pictures not pasted.
    await expect(toast(page, "لم تُلصق الصور")).toHaveCount(0);
  });
});

test.describe("R3 double presses against an 800 ms mock (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R3a toolbar «حفظ», header save dblclick, Ctrl+S twice", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 });
    await open(page, EDIT(DRAFT_ID), text(page));
    const counts = {};
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" ١");
    await page.locator("[data-editor-toolbar]").getByRole("button", { name: "حفظ", exact: true }).dblclick();
    await expect(saveState(page)).toHaveText("محفوظ على سرد", { timeout: 8000 });
    counts.toolbar = patches(state).length;
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" ٢");
    await page.keyboard.press("Control+s");
    await page.keyboard.press("Control+s");
    await page.keyboard.press("Control+s");
    await expect(saveState(page)).toHaveText("محفوظ على سرد", { timeout: 8000 });
    counts.ctrlS = patches(state).length - counts.toolbar;
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" ٣");
    await page.getByRole("button", { name: "حفظ المسودة" }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(saveState(page)).toHaveText("محفوظ على سرد", { timeout: 8000 });
    counts.enterTwice = patches(state).length - counts.toolbar - counts.ctrlS;
    counts.dryRuns = dryRuns(state).length;
    console.log("R3a", JSON.stringify(counts));
    expect(counts).toEqual({ toolbar: 1, ctrlS: 1, enterTwice: 1, dryRuns: 3 });
  });

  test("R3b publish confirm Enter twice; schedule submit Enter twice; delete confirm dblclick", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 });
    await open(page, EDIT(DRAFT_ID), text(page));
    // Schedule: Enter twice in the field.
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "جدولة النشر" }).click();
    const sheet = page.getByRole("dialog", { name: "جدولة النشر" });
    await expect(sheet.getByLabel("يوم النشر وساعته")).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(sheet).toBeHidden({ timeout: 8000 });
    const scheduled = patches(state).length;
    // Publish now: the confirm, Enter twice on its button.
    await page.getByRole("button", { name: "نشر الآن" }).click();
    const confirm = page.getByRole("alertdialog");
    await confirm.getByRole("button", { name: "نشر", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(confirm).toBeHidden({ timeout: 8000 });
    const published = patches(state).length - scheduled;
    // Unpublish then delete with dblclick.
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "حذف" }).dblclick();
    await expect(page).toHaveURL(new RegExp(`/dashboard/works/${WORK_ID}/edit`), { timeout: 8000 });
    const deletes = state.writes.filter((w) => w.method === "DELETE").length;
    const result = { scheduled, published, deletes, bodies: patches(state).map((w) => w.body) };
    console.log("R3b", JSON.stringify(result));
    expect({ scheduled, published, deletes }).toEqual({ scheduled: 1, published: 1, deletes: 1 });
  });

  test("R3c comments confirm dblclick and the conflict «حمّل آخر نسخة» dblclick", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {
      delay: 800,
      dryRun: { paragraphsRemoved: 1, commentsDeleted: 3, removed: [{ paragraphId: "p7", commentsCount: 3 }] },
    });
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await caretAtEnd(page, "في الصباح");
    await page.keyboard.type(" تغيير.");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    const dialog = page.getByRole("alertdialog").filter({ hasText: "التعليقات" });
    await expect(dialog).toBeVisible({ timeout: 8000 });
    await screenshot(page, "R3c-comment-loss-1440", { fullPage: false });
    // Cancel first: nothing saved, text kept.
    await dialog.getByRole("button", { name: "عُد إلى التحرير" }).click();
    await expect(dialog).toBeHidden();
    const afterCancel = { patches: patches(state).length, kept: (await text(page).textContent()).includes("تغيير."), state: await saveState(page).textContent() };
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(dialog).toBeVisible({ timeout: 8000 });
    await dialog.getByRole("button", { name: "احفظ واحذف التعليقات" }).dblclick();
    await expect(saveState(page)).toHaveText("محفوظ على سرد", { timeout: 8000 });
    const result = { afterCancel, patches: patches(state).length, dryRuns: dryRuns(state).length };
    console.log("R3c", JSON.stringify(result));
    expect(result).toEqual({ afterCancel: { patches: 0, kept: true, state: "تغييرات غير محفوظة" }, patches: 1, dryRuns: 2 });
  });
});

test.describe("R4 a new chapter and history (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R4a create while typing (dirty at the answer), save again, Back asks, «تجاهل» lands before /new; Forward", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 });
    await open(page, "/dashboard/works", page.locator("main h1"));
    const before = await page.evaluate(() => history.length);
    await page.goto(NEW());
    await expect(text(page)).toBeVisible();
    await page.getByLabel("عنوان الفصل").fill("فصل المراجعة");
    await text(page).click();
    await page.keyboard.type("السطر الأول.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await page.keyboard.type(" كُتب أثناء الحفظ.");
    await expect(page).toHaveURL(new RegExp(`${EDIT(CREATED_ID)}$`), { timeout: 8000 });
    await page.keyboard.type(" وبعده.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(saveState(page)).toHaveText("محفوظ على سرد", { timeout: 8000 });
    const posts = state.writes.filter((w) => w.method === "POST" && w.path.endsWith("/chapter")).length;
    const lastPatch = patches(state).at(-1)?.body;
    // Dirty again, then Back.
    await page.keyboard.type(" ثم عدّلت.");
    await page.goBack();
    const leave = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(leave).toBeVisible();
    await leave.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    const afterLength = await page.evaluate(() => history.length);
    await page.goForward();
    await page.waitForTimeout(800);
    const forwardUrl = page.url();
    const result = { posts, lastPatch, historyBefore: before, historyAfter: afterLength, forwardUrl };
    console.log("R4a", JSON.stringify(result));
    expect(posts).toBe(1);
    expect(lastPatch.baseRevision).toBe(1);
    expect(forwardUrl).not.toMatch(/\/chapters\/new$/);
  });

  test("R4b Back pressed while the create is on its way (dirty): dialog; «متابعة التعديل»; the URL becomes the chapter's", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 1500 });
    await open(page, "/dashboard/works", page.locator("main h1"));
    await page.goto(NEW());
    await page.getByLabel("عنوان الفصل").fill("فصل");
    await text(page).click();
    await page.keyboard.type("نص.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await page.goBack();
    const leave = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(leave).toBeVisible();
    await page.waitForTimeout(2000);
    await leave.getByRole("button", { name: "متابعة التعديل" }).click();
    await page.waitForTimeout(500);
    const result = { url: page.url(), state: await saveState(page).textContent(), writes: sentWrites(state), history: await page.evaluate(() => [history.length, JSON.stringify(history.state)]) };
    console.log("R4b", JSON.stringify(result));
    // Then Back again (clean): leaves to /dashboard/works
    await page.goBack();
    await page.waitForTimeout(800);
    console.log("R4b-back", page.url(), await leave.isVisible());
  });

  test("R4c new chapter: the create fails, retry; a 2nd failure; then save works: one chapter", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["create"]) });
    await page.goto(NEW());
    await expect(text(page)).toBeVisible();
    await text(page).click();
    await page.keyboard.type("نص فصل جديد.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const banner = page.getByRole("alert").filter({ hasText: "نصّك" });
    await expect(banner).toBeVisible();
    await screenshot(page, "R4c-create-failed-1440", { fullPage: false });
    await banner.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(page).toHaveURL(new RegExp(`${EDIT(CREATED_ID)}$`));
    console.log("R4c", JSON.stringify({ writes: sentWrites(state), title: state.writes.at(-1).body.title }));
  });
});

test.describe("R5 typing during the dry run and the save (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R5 typing during both stays in the editor, unsaved; the body is what was there at the press", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 900 });
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" أ");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await page.waitForTimeout(200);
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" ب"); // during the dry run
    await expect.poll(() => patches(state).length, { timeout: 5000 }).toBe(1);
    await page.keyboard.type(" ج"); // during the save
    await expect(toast(page, "حُفظت المسودة")).toBeVisible({ timeout: 5000 });
    const result = { sent: patches(state)[0].body.content, shown: await text(page).textContent(), state: await saveState(page).textContent() };
    console.log("R5", JSON.stringify(result));
    expect(result.sent).toContain("سطر ثانٍ في المسودة. أ</p>");
    expect(result.shown).toContain("سطر ثانٍ في المسودة. أ ب ج");
    expect(result.state).toBe("تغييرات غير محفوظة");
  });
});

test.describe("R6 409, then restore, then save (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R6 her text aside, restored, saved over the new revision; nothing of hers lost", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" نسختي.");
    savedElsewhere(state, DRAFT_ID, "نسخة الهاتف.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    const conflict = page.getByRole("alertdialog").filter({ hasText: "آخر نسخة" });
    await expect(conflict).toBeVisible();
    await screenshot(page, "R6-conflict-before-1440", { fullPage: false });
    await conflict.getByRole("button", { name: "حمّل آخر نسخة" }).click();
    await expect(conflict).toBeHidden();
    await expect(text(page)).toContainText("نسخة الهاتف.");
    await screenshot(page, "R6-conflict-after-1440", { fullPage: false });
    await page.getByRole("button", { name: "استعادة نسختي" }).click();
    await expect(text(page)).toContainText("نسختي.");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    const result = { bodies: patches(state).map((w) => ({ base: w.body.baseRevision, content: w.body.content })), aside: await page.getByRole("button", { name: "استعادة نسختي" }).count() };
    console.log("R6", JSON.stringify(result));
    expect(result.bodies.at(-1).base).toBe(4);
    expect(result.bodies.at(-1).content).toContain("نسختي.");
  });
});

test.describe("R7 format (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R7a every kind: the loaded HTML is written back unchanged, and cleaned as the editor before 5B cleaned it", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    const result = await page.evaluate(async () => {
      const lab = await import("/tests/chapter-editor-review/roundtrip.js");
      const live = document.querySelector(".ProseMirror").editor;
      const html = live.getHTML();
      return lab.compare(html);
    });
    console.log("R7a", JSON.stringify(result, null, 1));
    expect(result.roundTrip).toBe(result.input);
    expect(result.twice).toBe(result.input);
    expect(result.newClean).toBe(result.oldClean);
    // The fixture's chapter as format v1 writes it (the same bytes the editor before 5B wrote: review of f609cc0).
    expect(result.input).toBe(
      "<p>كان <strong>الليل</strong> طويلاً، و<em>الريح</em> تعوي خلف <u>الأبواب</u> المغلقة.</p>" +
        "<p>قال الحارس: «لن يمرّ أحد الليلة»<br>ثم أغلق الباب <s>بالقفل القديم</s> بالسلسلة.</p>" +
        '<p data-kind="center">يا ليلُ الصبُّ متى غدُهُ<br>أقيامُ الساعةِ موعدُهُ</p>' +
        '<p data-kind="quote">عزيزي أحمد،</p>' +
        '<p data-kind="quote">لا تنتظرني عند البئر. سأعود حين <em>ينطفئ</em> آخر مشعل في الممر الشمالي.</p>' +
        '<hr class="sard-scene-break">' +
        '<p data-kind="image"><img src="https://images.test/chapter-images/5a000000/map.webp">خريطة المدينة القديمة</p>' +
        "<p>في الصباح، وجد الأمير الرسالة تحت وسادته، مطوية كما يطوي الجنود أوامرهم.</p>"
    );
  });

  test("R7b paste: Word, Google Docs, a web page, plain text, through the real editor", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    const samples = {
      word:
        `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style>p.MsoNormal{margin:0}</style></head><body lang=AR-SA><!--StartFragment-->` +
        `<p class=MsoNormal dir=RTL style='text-align:right;direction:rtl'><b><span lang=AR-SA style='font-family:"Arial"'>عنوان عريض</span></b><span lang=AR-SA> ثم <i>مائل</i> و<u>تحته خط</u> و<s>مشطوب</s></span></p>` +
        `<p class=MsoNormal align=center dir=RTL style='text-align:center'><span lang=AR-SA>بيت شعر في الوسط<br>والشطر الثاني</span></p>` +
        `<h2 dir=RTL>عنوان فرعي</h2><ul><li>بند أول</li><li>بند ثانٍ</li></ul>` +
        `<table><tr><td>خلية</td><td>أخرى</td></tr></table>` +
        `<p class=MsoNormal><span style='color:red;font-size:20pt'>ملوّن</span> <a href="https://example.com">رابط</a></p>` +
        `<p class=MsoNormal><img width=100 height=50 src="file:///C:/Users/a/image001.png"></p>` +
        `<!--EndFragment--></body></html>`,
      gdocs:
        `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-abc"><p dir="rtl" style="line-height:1.38;text-align:right;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-weight:700;">غامق</span><span style="font-size:11pt;font-weight:400;"> عادي </span><span style="font-style:italic;">مائل</span><span style="text-decoration:underline;"> مسطر</span><span style="text-decoration:line-through;"> مشطوب</span></p><br><p dir="rtl" style="text-align:center;"><span>وسط من مستندات جوجل</span></p><p dir="rtl"><span><img src="https://lh7-us.googleusercontent.com/abc" width="100"></span></p></b>`,
      web:
        `<div><h1>عنوان صفحة</h1><blockquote><p>اقتباس من صفحة</p></blockquote><p>فقرة <code>كود</code> <sup>١</sup> <mark>مظلل</mark></p><figure><img src="https://example.com/x.jpg"><figcaption>تعليق</figcaption></figure><p><img src="https://images.test/chapter-images/5a000000/map.webp"></p><hr><pre>سطر محفوظ</pre></div>`,
    };
    const out = {};
    for (const [name, html] of Object.entries(samples)) {
      const before = await page.locator("[data-sonner-toast]").count();
      out[name] = await page.evaluate((h) => {
        const editor = document.querySelector(".ProseMirror").editor;
        editor.commands.setContent("<p></p>");
        editor.commands.focus("end");
        editor.view.pasteHTML(h);
        return editor.getHTML();
      }, html);
      await page.waitForTimeout(400);
      out[`${name}Toasts`] = (await page.locator("[data-sonner-toast]").allTextContents()).slice(before);
    }
    out.plain = await page.evaluate(() => {
      const editor = document.querySelector(".ProseMirror").editor;
      editor.commands.setContent("<p></p>");
      editor.commands.focus("end");
      editor.view.pasteText("سطر أول\nسطر ثانٍ\n\nفقرة بعد سطر فارغ\t مع   مسافات");
      return editor.getHTML();
    });
    console.log("R7b", JSON.stringify(out, null, 1));
    await screenshot(page, "R7b-paste-web-1440", { fullPage: false });
    // Plain text as format v1 reads it: a single line break stays in the paragraph, a blank line ends it.
    expect(out.plain).toMatch(/^<p>سطر أول<br>سطر ثانٍ<\/p><p>فقرة بعد سطر فارغ/);
    expect(out.plain.match(/<p>/g)).toHaveLength(2);
    // Table cells are paragraphs of their own, never run together.
    expect(out.word).toContain("<p>خلية</p><p>أخرى</p>");
    expect(out.word).not.toContain("خليةأخرى");
    // A picture on another host, even under /chapter-images/, isn't Sard's: dropped with the note.
    expect(out.web).not.toContain("<img");
    expect(out.webToasts.join(" ")).toContain("لم تُلصق الصور");
  });
});

test.describe("R8 long and huge (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R8 typing in a 93,000-character chapter; pasting 150,000 characters", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(LONG_ID), text(page));
    await caretAtEnd(page, "مشى الأمير");
    const t0 = Date.now();
    await page.keyboard.type("كلمات قليلة للتجربة", { delay: 0 });
    const typing = Date.now() - t0;
    const counts = await page.getByTestId("chapter-characters").textContent();
    const huge = "ب".repeat(1500) + " ";
    const t1 = Date.now();
    await page.evaluate((chunk) => {
      const editor = document.querySelector(".ProseMirror").editor;
      editor.commands.focus("end");
      editor.view.pasteHTML(Array.from({ length: 100 }, () => `<p>${chunk}</p>`).join(""));
    }, huge);
    await page.waitForTimeout(500);
    const paste = Date.now() - t1;
    const over = await page.getByTestId("chapter-characters").textContent();
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    const banner = await page.getByRole("alert").first().textContent();
    await screenshot(page, "R8-over-limit-1440", { fullPage: false });
    const result = { typingMs: typing, counts, pasteMs: paste, over, banner, writes: state.writes.length };
    console.log("R8", JSON.stringify(result));
    expect(state.writes.length).toBe(0);
  });
});

test.describe("R9 visual extras", () => {
  test("R9a phone with the keyboard up (390×420): the sticky toolbar while typing low in a long chapter", async ({ browser, baseURL }) => {
    for (const theme of ["dark", "light"]) {
      const context = await browser.newContext(contextOptions({ width: 390, height: 420, theme }));
      const page = await context.newPage();
      await signIn(context, baseURL);
      await prepare(page, baseURL);
      await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
      await caretAtEnd(page, "في الصباح");
      await page.keyboard.type(" ك");
      await settle(page);
      const box = await page.locator("[data-editor-toolbar]").boundingBox();
      console.log("R9a", theme, JSON.stringify(box), await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
      await screenshot(page, `R9a-phone-keyboard-${theme}`, { fullPage: false });
      // RTL selection over a bold word.
      await page.evaluate(() => {
        const editor = document.querySelector(".ProseMirror").editor;
        editor.commands.setTextSelection({ from: 3, to: 14 });
      });
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `R9a-phone-selection-${theme}`, { fullPage: false });
      await context.close();
    }
  });

  test("R9b 768 light: a draft, the toolbar row; the schedule sheet; failures", async ({ browser, baseURL }) => {
    const context = await browser.newContext(contextOptions({ width: 768, height: 1000, theme: "light" }));
    const page = await context.newPage();
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["server"]) });
    await open(page, EDIT(SCHEDULED_ID), text(page));
    await settle(page);
    await screenshot(page, "R9b-768-light-scheduled", { fullPage: false });
    await caretAtEnd(page, "فصل مجدول");
    await page.keyboard.type(" ثم.");
    await page.getByRole("button", { name: "حفظ", exact: true }).first().click();
    await expect(page.getByRole("alert").filter({ hasText: "نصّك" })).toBeVisible();
    await screenshot(page, "R9b-768-light-failed", { fullPage: false });
    console.log("R9b", JSON.stringify(state.writes.map((w) => w.method)));
    await context.close();
  });

  test("R9c editor vs reader typography (computed): Naskh 20/1.9, paragraph gap, quote bar, centered", async ({ page, context, baseURL }) => {

    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    const editor = await page.evaluate(() => {
      const root = document.querySelector(".ProseMirror");
      const css = (el) => {
        const s = getComputedStyle(el);
        return { font: s.fontFamily.split(",")[0], size: s.fontSize, lh: s.lineHeight, mb: s.marginBottom, align: s.textAlign, bis: s.borderInlineStartWidth, pis: s.paddingInlineStart };
      };
      return {
        p: css(root.querySelector("p")),
        center: css(root.querySelector('p[data-kind="center"]')),
        quote: css(root.querySelector('p[data-kind="quote"]')),
        hr: getComputedStyle(root.querySelector("hr"), "::after").content,
      };
    });
    console.log("R9c editor", JSON.stringify(editor));
  });
});

test.describe("R10 captions, schedule refusals, unschedule while dirty (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R10a a caption typed, then Ctrl+S without leaving the field", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    const field = text(page).locator(".sard-chapter-image").getByLabel("التعليق التوضيحي للصورة");
    await field.fill("خريطة جديدة للمدينة");
    const stateWhileTyping = await saveState(page).textContent();
    await page.keyboard.press("Control+s");
    await page.waitForTimeout(800);
    const toasts = await page.locator("[data-sonner-toast]").allTextContents();
    const result = { stateWhileTyping, toasts, patches: patches(state).map((w) => w.body.content?.match(/data-kind="image"><img[^>]*>([^<]*)/)?.[1]) };
    console.log("R10a", JSON.stringify(result));
    expect(result.patches.length, "Ctrl+S saves the caption she typed").toBe(1);
    expect(result.stateWhileTyping, "a caption being typed is a change").toBe("تغييرات غير محفوظة");
    expect(result.patches[0]).toBe("خريطة جديدة للمدينة");
    await expect(field).toBeFocused();
  });

  test("R10a2 a caption being typed: the leave guard asks on a reload and on a link; blanking it is a change too", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    const field = text(page).locator(".sard-chapter-image").getByLabel("التعليق التوضيحي للصورة");
    await field.click();
    await field.press("End");
    await page.keyboard.type(" الجديدة");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
    const prompts = [];
    page.on("dialog", (dialog) => {
      prompts.push(dialog.type());
      dialog.dismiss();
    });
    await page.reload({ timeout: 3000 }).catch(() => {});
    await expect.poll(() => prompts).toEqual(["beforeunload"]);
    await expect(field).toHaveValue("خريطة المدينة القديمة الجديدة");
    await page.getByRole("navigation", { name: "مسار التنقل" }).getByRole("link", { name: "ظل الأمير" }).click();
    const leave = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(leave).toBeVisible();
    await leave.getByRole("button", { name: "متابعة التعديل" }).click();
    // Typing it back as it was is no change.
    await field.fill("خريطة المدينة القديمة");
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    await field.fill("");
    await expect(saveState(page)).toHaveText("تغييرات غير محفوظة");
  });

  test("R10b «تغيير الموعد» on a chapter its schedule published meanwhile (ScheduleRequiresDraft)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["scheduleRequiresDraft"]) });
    await open(page, EDIT(SCHEDULED_ID), text(page));
    state.chapters[SCHEDULED_ID].status = "Published";
    state.chapters[SCHEDULED_ID].publishAt = null;
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "تغيير الموعد" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: "نقل الموعد" }).or(sheet.locator('button[type="submit"]')).first().click();
    await page.waitForTimeout(1200);
    const result = {
      banner: await page.getByRole("alert").allTextContents(),
      header: await page.locator("main header").textContent(),
      gets: state.writes.length,
    };
    console.log("R10b", JSON.stringify(result));
    await screenshot(page, "R10b-schedule-refused-1440", { fullPage: false });
    // The chapter is read again (as the app does): the page shows it out, without its schedule.
    await expect(toast(page, "نُشر الفصل في موعده قبل تغيير الموعد")).toBeVisible();
    const header = page.locator("main header");
    await expect(header.getByText("منشور", { exact: true })).toBeVisible();
    await expect(header.getByText("مجدول", { exact: true })).toHaveCount(0);
    await expect(header.getByRole("button", { name: "حفظ التعديلات" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("R10c unschedule while dirty: the schedule alone; text stays unsaved", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(SCHEDULED_ID), text(page));
    await caretAtEnd(page, "فصل مجدول");
    await page.keyboard.type(" غير محفوظ.");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "إزالة الموعد" }).click();
    await page.waitForTimeout(800);
    const result = { bodies: patches(state).map((w) => w.body), state: await saveState(page).textContent() };
    console.log("R10c", JSON.stringify(result));
    expect(result.bodies).toEqual([{ publishAt: null }]);
  });

  test("R10d publish a dirty draft: one request with the text and the status, dry run first", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" قبل النشر.");
    await page.getByRole("button", { name: "نشر", exact: true }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("تُحفظ تعديلاتك معه.");
    await confirm.getByRole("button", { name: "نشر", exact: true }).click();
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    const result = { writes: state.writes.map((w) => ({ dry: w.dryRun, keys: Object.keys(w.body).sort(), status: w.body.status, base: w.body.baseRevision })) };
    console.log("R10d", JSON.stringify(result));
    expect(result.writes).toEqual([
      { dry: true, keys: ["baseRevision", "content", "status", "title"], status: "Published", base: 3 },
      { dry: false, keys: ["baseRevision", "content", "status", "title"], status: "Published", base: 3 },
    ]);
  });

  test("R10e schedule a dirty draft: text + publishAt + baseRevision, no status", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.type(" قبل الجدولة.");
    await page.getByRole("button", { name: "خيارات الفصل" }).click();
    await page.getByRole("menuitem", { name: "جدولة النشر" }).click();
    const sheet = page.getByRole("dialog", { name: "جدولة النشر" });
    await expect(sheet).toContainText("تُحفظ تعديلاتك مع الموعد.");
    await sheet.getByRole("button", { name: "جدولة", exact: true }).click();
    await expect(saveState(page)).toHaveText("محفوظ على سرد");
    const result = { writes: state.writes.map((w) => ({ dry: w.dryRun, keys: Object.keys(w.body).sort() })) };
    console.log("R10e", JSON.stringify(result));
    expect(result.writes.at(-1).keys).toEqual(["baseRevision", "content", "publishAt", "title"]);
  });
});

test.describe("R11 zoom checks", () => {
  test("R11 the counts and keys hint at 390 (zoomed); the toolbar's focus ring at 1440", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...contextOptions({ width: 390, height: 844, theme: "light" }), deviceScaleFactor: 3 });
    const page = await context.newPage();
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await settle(page);
    await screenshot(page, "R11-counts-390-zoom", { locator: page.locator("#chapter-counts"), margin: 4 });
    const hint = await page.locator("#chapter-counts p").last().evaluate((p) => p.innerText);
    console.log("R11 hint", JSON.stringify(hint));
    await context.close();
  });
});

test("R12 the keys hint DOM", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await prepare(page, baseURL);
  await open(page, EDIT(DRAFT_ID), text(page));
  const info = await page.locator("#chapter-counts p").last().evaluate((p) => ({
    html: p.outerHTML,
    dir: getComputedStyle(p).direction,
    kbd: [...p.querySelectorAll("kbd")].map((k) => [getComputedStyle(k).unicodeBidi, getComputedStyle(k).direction]),
  }));
  console.log("R12", JSON.stringify(info));
});

test("R13 the keys hint geometry", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await prepare(page, baseURL);
  await open(page, EDIT(DRAFT_ID), text(page));
  const info = await page.locator("#chapter-counts p").last().evaluate((p) => {
    const [k1, k2] = p.querySelectorAll("kbd");
    const textNode = k2.previousSibling; // "لفقرة جديدة، و"
    const range = document.createRange();
    const i = textNode.textContent.lastIndexOf("و");
    range.setStart(textNode, i);
    range.setEnd(textNode, i + 1);
    const w = range.getBoundingClientRect();
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; };
    return { enter: r(k1), waw: [Math.round(w.left), Math.round(w.right)], shiftEnter: r(k2), p: r(p) };
  });
  console.log("R13", JSON.stringify(info));
});

test("R14 phone with the keyboard up and a failure banner (390×420)", async ({ browser, baseURL }) => {
  const context = await browser.newContext(contextOptions({ width: 390, height: 420, theme: "dark" }));
  const page = await context.newPage();
  await signIn(context, baseURL);
  await prepare(page, baseURL, { refuse: new Set(["server"]) });
  await open(page, EDIT(LONG_ID), text(page));
  await caretAtEnd(page, "مشى الأمير");
  await page.keyboard.type(" ثم");
  await page.keyboard.press("Control+s");
  await expect(page.getByRole("alert").filter({ hasText: "نصّك" })).toBeVisible();
  await page.keyboard.type(" عاد");
  await settle(page);
  const sticky = await page.locator(".sticky").first().boundingBox();
  console.log("R14", JSON.stringify(sticky));
  await screenshot(page, "R14-phone-keyboard-failure", { fullPage: false });
  // The toolbar (one row) and a one-line banner: about a quarter of the screen, not half.
  expect(sticky.height, "the sticky toolbar and banner").toBeLessThanOrEqual(112);
  const banner = page.getByRole("alert").filter({ hasText: "نصّك" });
  const line = banner.getByRole("button", { expanded: false });
  await line.click();
  await expect(banner.getByRole("button", { expanded: true })).toBeVisible();
  await screenshot(page, "R14-phone-keyboard-failure-open", { fullPage: false });
  await banner.getByRole("button", { name: "إخفاء" }).click();
  await expect(banner).toHaveCount(0);
  await context.close();
});

test.describe("R15 shortcuts and a selected picture (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R15a Ctrl+Shift+B makes a quote, again makes it text; Ctrl+Shift+E centers", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, EDIT(DRAFT_ID), text(page));
    await caretAtEnd(page, "سطر ثانٍ");
    await page.keyboard.press("Control+Shift+B");
    const quoted = await editorHtml(page);
    await page.keyboard.press("Control+Shift+B");
    const back = await editorHtml(page);
    await page.keyboard.press("Control+Shift+E");
    const centered = await editorHtml(page);
    console.log("R15a", JSON.stringify({ quoted, back, centered }));
    expect(quoted).toContain('<p data-kind="quote">سطر ثانٍ');
    expect(back).toContain("<p>سطر ثانٍ");
    expect(centered).toContain('<p data-kind="center">سطر ثانٍ');
  });

  test("R15b a picture selected (clicked), then a picture file pasted: is the selected one replaced?", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    await page.evaluate(() => {
      const editor = document.querySelector(".ProseMirror").editor;
      let pos = null;
      editor.state.doc.forEach((node, offset) => {
        if (node.type.name === "chapterImage") pos = offset;
      });
      editor.commands.setNodeSelection(pos);
      editor.commands.focus();
    });
    const before = await text(page).locator("img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")));
    await text(page).evaluate((element, bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], "b.png", { type: "image/png" }));
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, [...PICTURE]);
    await expect.poll(() => sentWrites(state).length).toBe(1);
    await page.waitForTimeout(800);
    const after = await text(page).locator("img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")));
    console.log("R15b", JSON.stringify({ before, after }));
    expect(after, "the picture that was selected is still there").toContain(before[0]);
  });
});

test.describe("R16 a picture dropped (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("R16 a picture file dropped on a paragraph goes there; a selected picture is never replaced", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL);
    await open(page, EDIT(PUBLISHED_ID), text(page).locator("img"));
    // The caret is in the first paragraph, the picture far below: the drop decides where the new one goes.
    await caretAtEnd(page, "كان الليل");
    const target = text(page).locator("p", { hasText: "عزيزي أحمد" });
    const box = await target.boundingBox();
    await text(page).evaluate(
      (element, { bytes, x, y }) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array(bytes)], "dropped.png", { type: "image/png" }));
        element.dispatchEvent(new DragEvent("drop", { dataTransfer: data, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      },
      { bytes: [...PICTURE], x: box.x + 10, y: box.y + box.height / 2 }
    );
    await expect(text(page).locator(`img[src="${UPLOADED_URL}"]`)).toHaveCount(1);
    expect(sentWrites(state)).toEqual([`POST /api/novel/${WORK_ID}/chapter-images`]);
    const html = await editorHtml(page);
    const dropped = html.indexOf(UPLOADED_URL);
    expect(dropped, "after the paragraph it was dropped on").toBeGreaterThan(html.indexOf("عزيزي أحمد"));
    expect(dropped, "before the next block").toBeLessThan(html.indexOf("لا تنتظرني"));
    expect(html, "the first paragraph untouched").toContain("<p>كان <strong>الليل</strong> طويلاً، و<em>الريح</em> تعوي خلف <u>الأبواب</u> المغلقة.</p>");
    expect(html, "the map still there").toContain("map.webp");
  });
});
