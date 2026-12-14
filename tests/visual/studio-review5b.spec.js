import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { NEW_ID, WORK_ID, solidPng, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, preparePage, screenshot } from "./harness.js";

const COVER = solidPng(600, 900);
const EDIT = (id) => `/dashboard/works/${id}/edit`;
const writesOf = (state, prefix) => state.writes.filter((w) => w.startsWith(prefix));
const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
};
const prepare = async (page, baseURL, overrides = {}, tab) => {
  const guard = await preparePage(page, baseURL);
  const state = await studioApi(page, studioState(overrides));
  if (tab) await page.addInitScript((t) => sessionStorage.setItem("work-editor-active-tab", t), tab);
  return { guard, state };
};
const pickCover = async (page) => {
  await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: COVER });
  const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
  await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
  await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
  await expect(sheet).toBeHidden();
};

test.use(contextOptions(VARIANTS[2]));

test("details saved, cover refused: says so, only the cover is pending, a retry sends only the cover", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  const { state } = await prepare(page, baseURL, { refuse: new Set(["cover"]) }, "details");
  await page.goto(EDIT(WORK_ID));
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.getByLabel("العنوان").fill("ظل الأمير الجديد");
  await pickCover(page);
  await page.getByRole("button", { name: "حفظ التعديلات" }).click();
  await expect(page.getByText("حُفظت التفاصيل، لكن تعذّر رفع الغلاف.")).toBeVisible();
  await screenshot(page, "review5a/cover-refused-after-details-1440", { fullPage: false });
  expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)).toHaveLength(1);
  expect(writesOf(state, "PATCH /api/myworks/novel-cover")).toHaveLength(1);
  await expect(page.locator("main h1")).toHaveText("ظل الأمير الجديد");
  state.refuse = new Set();
  await page.getByRole("button", { name: "حفظ التعديلات" }).click();
  await expect.poll(() => writesOf(state, "PATCH /api/myworks/novel-cover").length).toBe(2);
  expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)).toHaveLength(1);
});

test("typing during a save in flight: is it kept?", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  const { state } = await prepare(page, baseURL, { delay: 1500 }, "details");
  await page.goto(EDIT(WORK_ID));
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.getByLabel("العنوان").fill("عنوان أول");
  await page.getByRole("button", { name: "حفظ التعديلات" }).click();
  await page.waitForTimeout(200);
  const editable = await page.getByLabel("النبذة").isEditable();
  await page.getByLabel("النبذة").fill("نبذة كتبتها أثناء الحفظ.");
  await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(1);
  await page.waitForTimeout(2500);
  const summary = await page.getByLabel("النبذة").inputValue();
  const dirtyNote = await page.getByText("لديك تعديلات لم تُحفظ بعد.").count();
  console.log("RESULT typing during save", JSON.stringify({ editable, summary, dirtyNote }));
  expect(summary, "her typing during the save is kept").toBe("نبذة كتبتها أثناء الحفظ.");
  expect(dirtyNote, "and still marked unsaved").toBe(1);
  await expect(page.locator("main h1")).toHaveText("عنوان أول");
});

test("Back from a novel just created", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await prepare(page, baseURL);
  await page.goto("/dashboard/works");
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.getByRole("link", { name: "رواية جديدة" }).click();
  await expect(page).toHaveURL(/\/novel\/create$/);
  await pickCover(page);
  await page.getByLabel("العنوان").fill("مدينة النحاس");
  await page.getByLabel("النبذة").fill("نبذة قصيرة للرواية.");
  await page.getByRole("button", { name: "فانتازيا" }).click();
  await page.getByRole("button", { name: "إنشاء الرواية" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/works/${NEW_ID}/edit$`), { timeout: 15000 });
  await page.evaluate(() => history.back());
  await page.waitForTimeout(1000);
  const url = page.url();
  const h1 = await page.locator("main h1").innerText().catch(() => null);
  const titleField = page.getByLabel("العنوان");
  const titleValue = (await titleField.count()) ? await titleField.inputValue() : null;
  console.log("RESULT back after create", JSON.stringify({ url, h1, titleValue }));
  await screenshot(page, "review5a/back-after-create-1440", { fullPage: false });
  // The new novel's page took the form's place: Back goes where she came from, not to an empty form.
  expect(url).toMatch(/\/dashboard\/works$/);
  expect(h1).toBe("لوحة التحكم الخاصة بأعمالك");
});

test("hidden novel: details can be saved without touching isDraft", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  const { state } = await prepare(page, baseURL, {}, "details");
  const hiddenId = "5a000000-0000-4000-8000-000000000003";
  await page.goto(EDIT(hiddenId));
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.getByRole("radio", { name: "مكتملة" }).click();
  await page.getByRole("button", { name: "حفظ التعديلات" }).click();
  await expect.poll(() => writesOf(state, `PATCH /api/myworks/${hiddenId} `).length).toBe(1);
  console.log("RESULT hidden body", writesOf(state, `PATCH /api/myworks/${hiddenId} `)[0]);
  expect(writesOf(state, `PATCH /api/myworks/${hiddenId} `)[0]).not.toContain("isDraft");
  expect(state.writes.filter((w) => /\/(draft|publish)$/.test(w))).toEqual([]);
});
