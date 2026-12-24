import { expect, test } from "@playwright/test";
import { mockReports } from "./visual/fixtures/reports.js";
import { preparePage } from "./visual/harness.js";

// The reports page's title and robots tag, for an admin and for whoever is refused: on a build, since in the dev server
// StrictMode drops the page's meta tags (playwright.config.js).

const TITLES = { admin: "البلاغات | سرد", member: "الصفحة غير موجودة | سرد" };

for (const [access, title] of Object.entries(TITLES)) {
  test(`${access}: «${title}», noindex`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "sard-auth-token", value: "test-token", url: baseURL }]);
    await preparePage(page, baseURL);
    await mockReports(page, { access });
    await page.goto("/admin/reports");
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
}
