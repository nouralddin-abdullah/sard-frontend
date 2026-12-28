import { expect, test } from "@playwright/test";
import { badgesApi, badgesState } from "./visual/fixtures/badges.js";
import { OTHER, profileApi } from "./visual/fixtures/profile.js";
import { preparePage } from "./visual/harness.js";

// The titles and robots tags of the badges' pages, while there are badges, while there are none, and for whom the server
// refuses: on a build, since in the dev server StrictMode drops the page's meta tags (playwright.config.js).

const NOT_FOUND = "الصفحة غير موجودة | سرد";

for (const [why, path, state, title, robots] of [
  ["her page", "/badges", {}, "الشارات | سرد", "noindex"],
  ["her page while there are none", "/badges", { enabled: false }, NOT_FOUND, "noindex"],
  ["another member's", `/profile/${OTHER.userName}/badges`, {}, `شارات ${OTHER.displayName} | سرد`, "noindex, follow"],
  ["another member's while there are none", `/profile/${OTHER.userName}/badges`, { enabled: false }, NOT_FOUND, "noindex"],
  ["the admins'", "/admin/badges", {}, "إدارة الشارات | سرد", "noindex"],
  ["the admins', for a member", "/admin/badges", { access: "member" }, NOT_FOUND, "noindex"],
]) {
  test(`${why}: «${title}», ${robots}`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "sard-auth-token", value: "test-token", url: baseURL }]);
    await preparePage(page, baseURL);
    await profileApi(page);
    await badgesApi(page, badgesState(state));
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", robots);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
}
