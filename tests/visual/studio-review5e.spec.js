import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { API, NEW_ID, WORK_ID, solidPng, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, preparePage } from "./harness.js";

const EDIT = (id) => `/dashboard/works/${id}/edit`;
test.use(contextOptions(VARIANTS[2]));
const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
};

test("reorder refused because a chapter was added elsewhere: can a retry ever succeed?", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  const state = await studioApi(page, studioState());
  // The real rule: the ids must be exactly the novel's chapters.
  let patches = 0;
  await page.route(`${API}/api/myworks/${WORK_ID}/chapters`, async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    patches += 1;
    const ids = route.request().postDataJSON().orderedChapterIds;
    const server = state.chapters[WORK_ID].map((c) => c.id);
    const same = ids.length === server.length && server.every((id) => ids.includes(id));
    if (!same) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "InvalidChapterOrder", message: "يجب أن يضم ترتيب الفصول كل فصل من فصول الرواية مرة واحدة" }) });
    return route.fallback();
  });
  await page.addInitScript(() => sessionStorage.setItem("work-editor-active-tab", "chapters"));
  await page.goto(EDIT(WORK_ID));
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  const ids = state.chapters[WORK_ID].map((c) => c.id);
  await page.getByTestId(`chapter-card-${ids[1]}-container`).getByRole("button", { name: /^نقل «/ }).focus();
  await page.keyboard.press("ArrowUp");
  // A chapter written in the app meanwhile.
  state.chapters[WORK_ID].push({ ...state.chapters[WORK_ID][13], id: "5a000000-c000-4000-8000-000000000099", title: "فصل من التطبيق" });
  const save = page.getByRole("button", { name: "حفظ الترتيب" });
  await save.click();
  // Refused: the chapters are read again, her order kept, the new one at the end, and she is told.
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تغيّرت فصول الرواية منذ فتحتها" })).toBeVisible();
  await expect(page.locator('[data-testid$="-container"][data-testid^="chapter-card-"]')).toHaveCount(16);
  await expect(save).toBeVisible();
  await save.click();
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "حُفظ ترتيب الفصول" })).toBeVisible();
  await expect(save).toHaveCount(0);
  console.log("RESULT reorder dead end", JSON.stringify({ patches }));
  expect(patches).toBe(2);
  const saved = state.chapters[WORK_ID].map((c) => c.id);
  expect(saved.slice(0, 2)).toEqual([ids[1], ids[0]]);
  expect(saved.at(-1)).toBe("5a000000-c000-4000-8000-000000000099");
});

test("Back from a novel just created, once its page has rendered", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  await studioApi(page, studioState());
  await page.goto("/dashboard/works");
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.getByRole("link", { name: "رواية جديدة" }).click();
  await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: solidPng(600, 900) });
  const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
  await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
  await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
  await page.getByLabel("العنوان").fill("مدينة النحاس");
  await page.getByLabel("النبذة").fill("نبذة قصيرة للرواية.");
  await page.getByRole("button", { name: "فانتازيا" }).click();
  await page.getByRole("button", { name: "إنشاء الرواية" }).click();
  await expect(page.locator("main h1")).toHaveText("مدينة النحاس", { timeout: 15000 });
  await page.goBack();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/dashboard\/works$/);
  await expect(page.locator("main h1")).toHaveText("لوحة التحكم الخاصة بأعمالك");
});
