import { expect, test } from "@playwright/test";
import { framesApi, framesState } from "./visual/fixtures/frames.js";
import { profileApi } from "./visual/fixtures/profile.js";
import { preparePage } from "./visual/harness.js";

// The titles and robots tags of the frames' pages, while there are frames, while there are none, and for whom the server
// refuses: on a build, since in the dev server StrictMode drops the page's meta tags (playwright.config.js).

const NOT_FOUND = "الصفحة غير موجودة | سرد";

for (const [why, path, state, title, signedIn = true] of [
  ["the shop", "/frames?frame=cat", {}, "الإطارات | سرد"],
  ["the shop, for a guest", "/frames", {}, "الإطارات | سرد", false],
  ["the shop while there is none", "/frames", { enabled: false }, NOT_FOUND],
  ["the admins'", "/admin/frames", {}, "إدارة الإطارات | سرد"],
  ["the admins', for a member", "/admin/frames", { access: "member" }, NOT_FOUND],
]) {
  test(`${why}: «${title}», noindex`, async ({ page, context, baseURL }) => {
    if (signedIn) await context.addCookies([{ name: "sard-auth-token", value: "test-token", url: baseURL }]);
    await preparePage(page, baseURL);
    await profileApi(page);
    await framesApi(page, framesState(state));
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
}
