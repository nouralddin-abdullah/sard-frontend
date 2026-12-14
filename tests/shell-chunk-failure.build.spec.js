import { test, expect } from "@playwright/test";

// The shell (headers, footers, bottom nav) lives in a chunk of its own (src/ui/layout/shell-chunk.js, grouped as
// "shell" by vite.config.js). When that file cannot load, the page must still render with a bare header, not go blank
// (Phase 1A-b, M1). Production build: the chunk's name, the early script's modulepreload and main.jsx's reload on a
// failed chunk are all build behaviour.

const API = "https://api-sareed.runasp.net";
// shell-<hash>.js (grouped) or shell-chunk-<hash>.js (SARD_NO_GROUPS=1), not shell-common-<hash>.js, which pages share.
const SHELL_FILE = /\/assets\/shell(?:-chunk)?-[\w-]{8}\.js$/;

const mockApi = async (page) => {
  await page.route(`${API}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = { items: [] };
    if (path === "/api/competition" || path === "/api/genre") body = [];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
};

for (const { path, heading } of [
  { path: "/", heading: "اكتشف الروايات العربية على سرد" },
  { path: "/login", heading: "مرحباً بعودتك" },
]) {
  test(`${path} still renders when the shell's chunk fails to load`, async ({ page }) => {
    await mockApi(page);
    let aborted = 0;
    await page.route(SHELL_FILE, (route) => {
      aborted += 1;
      return route.abort("failed");
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(path);

    // main.jsx reloads once for a chunk that failed; the second failure falls back (lazy-shell.jsx).
    await expect(page.locator("main h1")).toHaveText(heading);
    const header = page.locator('header[data-shell="header"]');
    await expect(header).toHaveCount(1);
    await expect(header.getByRole("link", { name: "سرد، الصفحة الرئيسية" })).toHaveAttribute("href", "/");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("main h1")).toHaveText(heading);
    expect(aborted, "the shell's chunk was requested (and refused)").toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}

test("the shell's chunk loads normally otherwise", async ({ page }) => {
  await mockApi(page);
  const shellRequests = [];
  page.on("request", (request) => {
    if (SHELL_FILE.test(new URL(request.url()).pathname)) shellRequests.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator("main h1")).toBeVisible();
  // The real header has the main navigation, which the stand-in doesn't.
  await expect(page.getByRole("navigation", { name: "التنقل الرئيسي" }).first()).toBeAttached();
  expect(shellRequests.length).toBeGreaterThan(0);
});
