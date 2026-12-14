import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { WORK_ID, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, preparePage } from "./harness.js";

const EDIT = (id) => `/dashboard/works/${id}/edit`;
test.use(contextOptions(VARIANTS[2]));
const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
};

for (const [stored, expected] of [["story", "التفاصيل"], ["privilege", "الوصول المبكر"], ["chapters", "الفصول"], ["bogus", "الفصول"]]) {
  test(`stored tab «${stored}» opens ${expected}`, async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await preparePage(page, baseURL);
    await studioApi(page, studioState());
    await page.addInitScript((t) => sessionStorage.setItem("work-editor-active-tab", t), stored);
    await page.goto(EDIT(WORK_ID));
    await expect(page.getByRole("tab", { selected: true })).toContainText(expected, { timeout: 20000 });
  });
}

test("delete answered 404: the row goes, an info toast", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  const state = await studioApi(page, studioState({ refuse: new Set(["deleteGone"]) }));
  await page.addInitScript(() => sessionStorage.setItem("work-editor-active-tab", "chapters"));
  await page.goto(EDIT(WORK_ID));
  const id = state.chapters[WORK_ID][3].id;
  await page.getByTestId(`chapter-card-${id}-menu-trigger`).click();
  await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
  await expect(page.getByTestId(`chapter-card-${id}-container`)).toHaveCount(0);
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "حُذف هذا الفصل من قبل." })).toBeVisible();
});

test("keyboard: tab order in a row, and the move announcement", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  const state = await studioApi(page, studioState());
  await page.addInitScript(() => sessionStorage.setItem("work-editor-active-tab", "chapters"));
  await page.goto(EDIT(WORK_ID));
  const ids = state.chapters[WORK_ID].map((c) => c.id);
  const handle = page.getByTestId(`chapter-card-${ids[2]}-container`).getByRole("button", { name: /^نقل «/ });
  await handle.focus();
  const seq = [];
  for (let i = 0; i < 4; i += 1) {
    seq.push(await page.evaluate(() => (document.activeElement.getAttribute("aria-label") || document.activeElement.textContent).slice(0, 40)));
    await page.keyboard.press("Tab");
  }
  await handle.focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  const live = await page.locator("p[aria-live='polite']").allInnerTexts();
  const describedBy = await handle.getAttribute("aria-describedby");
  const hint = describedBy ? await page.locator(`[id="${describedBy}"]`).innerText().catch(() => null) : null;
  console.log("RESULT keyboard", JSON.stringify({ seq, live, hint }));
});
