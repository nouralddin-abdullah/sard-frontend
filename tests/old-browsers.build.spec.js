import { test, expect } from "@playwright/test";

// The built app in a browser a little older than the build target: Safari and iOS 15.0–15.3 and Chromium before 93
// have no Object.hasOwn, Array.prototype.at, Array.prototype.findLast or structuredClone. A call to one of them while the
// entry loads blanked the whole site once (src/ui/useMediaQuery.js); react-markdown calls Object.hasOwn while rendering
// the legal pages (src/utils/polyfills.js covers it). The init script removes them before any of the app's code runs.
// Runs against a production build (playwright.config.js), with the API mocked.

const API = "https://api-sareed.runasp.net";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    delete Object.hasOwn;
    delete Array.prototype.at;
    delete Array.prototype.findLast;
    delete window.structuredClone;
  });
  await page.route(`${API}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/competition") return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
});

for (const [path, heading] of [
  ["/privacy", "سياسة الخصوصية"],
  ["/android", "سرد على هاتفك"],
]) {
  test(`${path} renders without Object.hasOwn, Array#at, Array#findLast and structuredClone`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(path);
    expect(await page.evaluate(() => typeof Object.hasOwn === "function")).toBe(true); // the app's polyfill
    await expect(page.locator("main h1").first()).toContainText(heading);
    await expect(page.locator("[data-site-header]")).toBeVisible();
    await expect(page.getByRole("link", { name: "سرد، الصفحة الرئيسية" }).first()).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

// Our own code, with no polyfill to lean on: Object.hasOwn stays missing (the polyfill can't add it), and a page
// without Markdown still renders, shell included.
test("/android renders with Object.hasOwn impossible to add", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Object, "hasOwn", { get: () => undefined, configurable: false });
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/android");
  expect(await page.evaluate(() => Object.hasOwn)).toBeUndefined();
  await expect(page.locator("main h1")).toHaveText("سرد على هاتفك");
  await expect(page.locator("[data-site-header]")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  expect(errors).toEqual([]);
});
