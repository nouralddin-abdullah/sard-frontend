import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { NEW_ID, solidPng, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, preparePage, screenshot } from "./harness.js";

const COVER = solidPng(600, 900);
test.use(contextOptions(VARIANTS[2]));

// Finding #1 of the review: after a successful create the form stays locked while the new novel's page loads (here
// held 3 s, a slow phone network): a second press sends nothing. The same on a build: studio-review5c.spec.js (dev).
for (const mode of ["build"]) {
  test(`(${mode}) after «إنشاء الرواية» succeeds, while the work page's code loads: a second press`, async ({ page, context, baseURL }) => {
    const base = baseURL;
    setSession({ author: true });
    await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: base }]);
    await preparePage(page, base);
    const state = await studioApi(page, studioState());
    // A slow phone network: the work page's code arrives 3 s after it is asked for.
    const held = [];
    await page.route(/\/(src\/pages\/work\/edit\.jsx|assets\/edit-[^/]*\.js)/, async (route) => {
      held.push(route.request().url());
      await new Promise((r) => setTimeout(r, 3000));
      await route.continue();
    });
    await page.goto(`${base}/novel/create`);
    await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
    await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: COVER });
    const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
    await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
    await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
    // The sheet is a modal <dialog>: until it has closed the page behind it is inert, and a fill there is lost (this
    // raced on main too, 2 runs in 4 on a build).
    await expect(sheet).toBeHidden();
    await page.getByLabel("العنوان").fill("مدينة النحاس");
    await page.getByLabel("النبذة").fill("نبذة قصيرة للرواية.");
    await page.getByRole("button", { name: "فانتازيا" }).click();
    const submit = page.getByRole("button", { name: "إنشاء الرواية" });
    await submit.click();
    await expect.poll(() => state.writes.length).toBe(1);
    await page.waitForTimeout(600);
    const stillThere = await submit.isVisible();
    const enabled = stillThere ? await submit.isEnabled() : null;
    await screenshot(page, `review5a/create-window-${mode}-1440`, { fullPage: false });
    if (stillThere) await submit.click({ timeout: 2000 }).catch(() => null);
    await page.waitForTimeout(4000);
    const posts = state.writes.filter((w) => w.startsWith("POST /api/myworks")).length;
    console.log("RESULT create window", mode, JSON.stringify({ held: held.length, url: page.url(), stillThere, enabled, posts }));
    expect(enabled, "the button is off once the novel is created").not.toBe(true);
    expect(posts, "one novel").toBe(1);
    await expect(page.locator("main h1")).toHaveText("مدينة النحاس", { timeout: 10000 });
  });
}
