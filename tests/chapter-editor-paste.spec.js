import { expect, test } from "@playwright/test";
import { setSession } from "./visual/fixtures/api.js";
import { CREATED_ID, DRAFT_ID, UPLOADED_URL, chapterEditorApi, editorState } from "./visual/fixtures/chapter-editor.js";
import { WORK_ID, solidPng, studioApi, studioState } from "./visual/fixtures/studio.js";
import { VARIANTS, contextOptions, preparePage } from "./visual/harness.js";
import { COVER_BUCKET_ORIGIN } from "../src/utils/cover-image.js";

// Pasting into the chapter editor (docs/design/page-inventory.md Phase 5B): what comes from Word, Google Docs, a web page
// or plain text keeps only what chapter format v1 has (backend #74: paragraphs, centered and quoted ones, bold,
// italic, underline, strikethrough, line breaks, scene breaks; table cells as paragraphs; pictures only when they are
// on Sard's own storage), plain text follows the format's rule (a blank line ends a paragraph), and a paste is
// an edit like any other: the save right after it sends it, with no keystroke in between, and leaving asks first. The
// API is mocked (tests/visual/fixtures): nothing reaches it. The paste is a real Ctrl+V of what the clipboard holds.

const TOKEN = "sard-auth-token";
const NEW = `/dashboard/works/${WORK_ID}/chapters/new`;
const EDIT = (chapterId) => `/dashboard/works/${WORK_ID}/chapters/${chapterId}/edit`;

const GOOGLE_DOCS =
  '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-5b5b5b5b-7fff-1234-5678-abcdef012345">' +
  '<p dir="rtl" style="line-height:1.38;text-align:right;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:700;font-style:normal;">الفصل</span><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:italic;"> يبدأ هنا</span></p>' +
  "<br>" +
  '<p dir="rtl" style="line-height:1.38;text-align:center;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:14pt;font-family:Amiri;color:#ff0000;font-weight:400;">بيتٌ في الوسط</span></p>' +
  '<p dir="rtl" style="line-height:1.38;text-align:right;"><span style="font-size:11pt;"><span style="border:none;display:inline-block;overflow:hidden;width:200px;height:100px;"><img src="https://lh7-rt.googleusercontent.com/docsz/AD_4nXexample?key=abc" width="200" height="100"></span></span></p>' +
  '<p dir="rtl" style="line-height:1.38;text-align:right;"><span style="font-size:11pt;color:#000000;font-weight:400;">ونصٌّ </span><span style="font-size:11pt;color:#000000;font-weight:400;text-decoration:line-through;">مشطوب</span><span style="font-size:11pt;color:#000000;font-weight:400;"> و</span><span style="font-size:11pt;color:#000000;font-weight:400;text-decoration:underline;">تحته خط</span></p>' +
  "</b>";

const WORD =
  '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8">' +
  "<style><!-- p.MsoNormal {margin:0cm; font-size:11.0pt; font-family:\"Calibri\",sans-serif;} --></style></head><body lang=AR-SA>" +
  "<!--StartFragment-->" +
  "<p class=MsoNormal dir=RTL style='text-align:right;direction:rtl'><b><span lang=AR-SA style='font-size:14.0pt;font-family:\"Traditional Arabic\",serif'>عنوان داخل الفصل</span></b><span lang=AR-SA><o:p></o:p></span></p>" +
  "<p class=MsoNormal align=center dir=RTL style='text-align:center;direction:rtl'><i><span lang=AR-SA>شعرٌ في الوسط</span></i></p>" +
  "<p class=MsoNormal dir=RTL style='text-align:right;direction:rtl'><span lang=AR-SA><o:p>&nbsp;</o:p></span></p>" +
  "<p class=MsoNormal dir=RTL><span lang=AR-SA>سطرٌ أول<br>وسطرٌ ثانٍ في الفقرة نفسها</span></p>" +
  "<p class=MsoNormal><img width=100 height=50 src=\"file:///C:/Users/kateba/AppData/Local/Temp/msohtmlclip1/01/clip_image001.png\"></p>" +
  "<!--EndFragment--></body></html>";

const WEB_PAGE =
  "<h2>عنوان قسم من موقع</h2>" +
  '<p>فقرة فيها <a href="https://example.com/x">رابط</a> و<code>رمز</code> و<span style="color:red;font-size:30px">لون</span>.</p>' +
  "<blockquote><p>اقتباس من صفحة ويب</p></blockquote>" +
  "<ul><li>عنصر أول</li><li>عنصر ثانٍ</li></ul>" +
  "<hr>" +
  '<p><img src="https://example.com/photo.jpg" alt="صورة"></p>' +
  `<p><img src="${COVER_BUCKET_ORIGIN}/chapter-images/5a000000/kept.webp"></p>` +
  // Not Sard's storage, though its path says chapter-images: dropped like any other page's picture.
  '<p><img src="https://elsewhere.example/chapter-images/5a000000/copied.webp"></p>' +
  "<table><tr><td>خلية</td><td>أخرى</td></tr></table>" +
  "<script>window.pasted = true</script>";

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "paste-token", url: baseURL }]);
};

const prepare = async (page, context, baseURL, overrides = {}) => {
  await signIn(context, baseURL);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const guard = await preparePage(page, baseURL);
  await studioApi(page, studioState());
  const state = await chapterEditorApi(page, editorState(overrides));
  return { guard, state };
};

/** Puts `html` (and its plain text) on the clipboard, as a copy from another program does. */
const copy = (page, html, plain) =>
  page.evaluate(
    async ({ html, plain }) => {
      const item = { "text/plain": new Blob([plain], { type: "text/plain" }) };
      if (html) item["text/html"] = new Blob([html], { type: "text/html" });
      await navigator.clipboard.write([new ClipboardItem(item)]);
    },
    { html, plain }
  );

const editor = (page) => page.locator(".ProseMirror");
const posted = (state) => state.writes.filter((write) => write.method === "POST" && write.path.endsWith("/chapter"));
const toast = (page, words) => page.locator("[data-sonner-toast]").filter({ hasText: words });

for (const variant of [VARIANTS[2], VARIANTS[0]]) {
  test.describe(`pasting into the chapter editor (${variant.width})`, () => {
    test.use(contextOptions(variant));

    test("pasted text is saved without a keystroke after it, and leaving asks first", async ({ page, context, baseURL }) => {
      const { guard, state } = await prepare(page, context, baseURL);
      await page.goto(NEW);
      await expect(editor(page)).toBeVisible({ timeout: 20000 });
      await page.getByLabel("عنوان الفصل").fill("فصل اختباري");
      const pasted = "هذا هو المحتوى الذي تم لصقه من الحافظة للتحقق من أن اللصق يعمل بشكل صحيح";
      await copy(page, null, pasted);
      await editor(page).click();
      await page.keyboard.press("ControlOrMeta+v");
      await expect(editor(page)).toHaveText(pasted);
      // The paste is an edit: the state says so, and leaving asks.
      await expect(page.getByTestId("save-status")).toHaveText("تغييرات غير محفوظة");
      await page.getByRole("navigation", { name: "مسار التنقل" }).getByRole("link", { name: "ظل الأمير" }).click();
      const leave = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
      await expect(leave).toBeVisible();
      await leave.getByRole("button", { name: "متابعة التعديل" }).click();

      // No keystroke after the paste: the save sends it.
      await page.getByRole("button", { name: "حفظ المسودة" }).click();
      await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
      expect(posted(state).map((write) => write.body)).toEqual([{ title: "فصل اختباري", content: `<p>${pasted}</p>`, status: "Draft" }]);
      await expect(page).toHaveURL(new RegExp(`${EDIT(CREATED_ID)}$`));
      await expect(page.locator("[data-sonner-toast][data-type=error]")).toHaveCount(0);
      expect(guard.errors).toEqual([]);
    });

    test("plain text as format v1 reads it: a blank line ends a paragraph, a single line break stays in it", async ({ page, context, baseURL }) => {
      const { guard, state } = await prepare(page, context, baseURL);
      await page.goto(NEW);
      await expect(editor(page)).toBeVisible({ timeout: 20000 });
      await copy(page, null, "سطر أول\nسطر ثانٍ\n\nفقرة ثالثة");
      await editor(page).click();
      await page.keyboard.press("ControlOrMeta+v");
      await page.getByRole("button", { name: "حفظ المسودة" }).click();
      await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
      expect(posted(state)[0].body.content).toBe("<p>سطر أول<br>سطر ثانٍ</p><p>فقرة ثالثة</p>");
      expect(guard.errors).toEqual([]);
    });
  });
}

test.describe("pasting formatted text (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("from Google Docs: bold, italic, strikethrough, underline and a centered paragraph stay; fonts, colours and its picture go", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, context, baseURL);
    await page.goto(NEW);
    await expect(editor(page)).toBeVisible({ timeout: 20000 });
    await copy(page, GOOGLE_DOCS, "الفصل يبدأ هنا\n\nبيتٌ في الوسط\n\nونصٌّ مشطوب وتحته خط");
    await editor(page).click();
    await page.keyboard.press("ControlOrMeta+v");
    await expect(toast(page, "لم تُلصق الصور التي نسختها")).toBeVisible();
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
    const content = posted(state)[0].body.content;
    expect(content).toBe(
      "<p><strong>الفصل</strong><em> يبدأ هنا</em></p>" +
        '<p data-kind="center">بيتٌ في الوسط</p>' +
        "<p>ونصٌّ <s>مشطوب</s> و<u>تحته خط</u></p>"
    );
    expect(content).not.toMatch(/style=|class=|span|googleusercontent|<b[ >]/);
    expect(guard.errors).toEqual([]);
  });

  test("from Word: bold, a centered italic line and a line break stay; its empty paragraph and its picture (a file) go", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, context, baseURL);
    await page.goto(NEW);
    await expect(editor(page)).toBeVisible({ timeout: 20000 });
    await copy(page, WORD, "عنوان داخل الفصل\nشعرٌ في الوسط\n\nسطرٌ أول\nوسطرٌ ثانٍ في الفقرة نفسها");
    await editor(page).click();
    await page.keyboard.press("ControlOrMeta+v");
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظ الفصل كمسودة")).toBeVisible();
    expect(posted(state)[0].body.content).toBe(
      "<p><strong>عنوان داخل الفصل</strong></p>" +
        '<p data-kind="center"><em>شعرٌ في الوسط</em></p>' +
        "<p>سطرٌ أول<br>وسطرٌ ثانٍ في الفقرة نفسها</p>"
    );
    expect(guard.errors).toEqual([]);
  });

  test("from a web page: headings, lists and links become text, a quote a quote, <hr> a scene break; only Sard's picture stays", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, context, baseURL);
    await page.goto(EDIT(DRAFT_ID));
    await expect(editor(page)).toContainText("سطر ثانٍ", { timeout: 20000 });
    await editor(page).locator("p", { hasText: "سطر ثانٍ" }).click();
    await editor(page).locator("p", { hasText: "سطر ثانٍ" }).evaluate((p) => {
      const instance = p.closest(".ProseMirror").editor;
      instance.commands.setTextSelection(instance.view.posAtDOM(p, p.childNodes.length));
    });
    await page.keyboard.press("Enter");
    await copy(page, WEB_PAGE, "عنوان قسم من موقع");
    await page.keyboard.press("ControlOrMeta+v");
    await expect(toast(page, "لم تُلصق الصور التي نسختها")).toBeVisible();
    await page.getByRole("button", { name: "حفظ المسودة" }).click();
    await expect(toast(page, "حُفظت المسودة")).toBeVisible();
    const save = state.writes.find((write) => write.method === "PATCH" && !write.dryRun).body;
    expect(save.content).toBe(
      "<p>مسودة لم تُنشر بعد: بداية الفصل الرابع عشر.</p><p>سطر ثانٍ في المسودة.</p>" +
        "<p>عنوان قسم من موقع</p>" +
        "<p>فقرة فيها رابط ورمز ولون.</p>" +
        '<p data-kind="quote">اقتباس من صفحة ويب</p>' +
        "<p>عنصر أول</p><p>عنصر ثانٍ</p>" +
        '<hr class="sard-scene-break">' +
        `<p data-kind="image"><img src="${COVER_BUCKET_ORIGIN}/chapter-images/5a000000/kept.webp"></p>` +
        "<p>خلية</p><p>أخرى</p>"
    );
    expect(await page.evaluate(() => window.pasted)).toBeUndefined();
    expect(guard.errors).toEqual([]);
  });

  test("a picture pasted as a file (a screenshot, a copied image) is uploaded to Sard and inserted", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, context, baseURL);
    await page.goto(EDIT(DRAFT_ID));
    await expect(editor(page)).toContainText("سطر ثانٍ", { timeout: 20000 });
    await editor(page).locator("p", { hasText: "مسودة لم تُنشر" }).click();
    const png = solidPng(32, 20).toString("base64");
    await page.evaluate(async (data) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": new Blob([bytes], { type: "image/png" }) })]);
    }, png);
    await page.keyboard.press("ControlOrMeta+v");
    await expect(editor(page).locator(`img[src="${UPLOADED_URL}"]`)).toBeVisible();
    expect(state.writes.filter((write) => write.path.endsWith("/chapter-images"))).toHaveLength(1);
    expect(guard.errors).toEqual([]);
  });
});
