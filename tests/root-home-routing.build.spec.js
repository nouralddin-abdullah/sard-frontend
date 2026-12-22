/* global process */
import { test, expect } from "@playwright/test";

const API = "https://api-sareed.runasp.net";
const SCREENS_DIR = process.env.ROOT_ROUTING_SCREENS_DIR;
const SITE = "https://www.sardnovels.com";
const TOKEN = "sard-auth-token";
const HOME_TITLE = "سرد - منصة الروايات العربية | اكتشف وشارك قصصك المفضلة";
const HOME_DESCRIPTION = "تابع أحدث الروايات العربية وأكثرها رواجاً على سرد، وتصفح الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي وغيرها، واقرأ الفصول الجديدة فور نشرها.";
const ABOUT_TITLE = "عن سرد | منصة عربية لقراءة الروايات وكتابتها";
const ABOUT_DESCRIPTION = "سرد (Sard Novels) منصة عربية لقراءة الروايات وكتابتها، يديرها مطوّر مستقل من مصر. النشر مجاني، ويربح الكاتب من هدايا القرّاء واشتراكات الوصول المبكر.";

const mockApi = async (page) => {
  await page.route(`${API}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = { items: [] };
    if (path === "/api/competition" || path === "/api/genre") body = [];
    if (path === "/api/User/my-profile") body = { userName: "reader", displayName: "قارئ", profilePhoto: null };
    if (path === "/api/Notification/unread-count") body = { unreadCount: 0 };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
};

const signIn = async (context, baseURL) => {
  await context.addCookies([{ name: TOKEN, value: "test-token", url: baseURL }]);
};

const expectMeta = async (page, { title, description, path }) => {
  await expect(page).toHaveTitle(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}${path}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${SITE}${path}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title);
  await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description);
};

test.beforeEach(async ({ page }) => mockApi(page));

test("root serves Home directly to guests and signed-in readers", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "مميزة اليوم" })).toBeVisible();
  await expectMeta(page, { title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/" });
  const blocks = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent)));
  // WebSite, then the Organization (the same two blocks the worker sends crawlers, SEO S4b).
  expect(blocks.map((block) => block["@type"])).toEqual(["WebSite", "Organization"]);
  expect(blocks[0].url).toBe(`${SITE}/`);
  expect(blocks[0]["@id"]).toBe(`${SITE}/#website`);
  expect(blocks[1]["@id"]).toBe(`${SITE}/#organization`);

  await signIn(context, baseURL);
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "مميزة اليوم" })).toBeVisible();
});

test("About is the unchanged Landing and never redirects signed-in readers", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await page.goto("/about");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: /اكتشف عالماً من/ })).toBeVisible();
  await expectMeta(page, { title: ABOUT_TITLE, description: ABOUT_DESCRIPTION, path: "/about" });
  // One block, the worker's AboutPage about the site's Organization (SEO S5).
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  const about = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(about["@type"]).toBe("AboutPage");
  expect(about.description).toBe(ABOUT_DESCRIPTION);
  expect(about.mainEntity["@id"]).toBe(`${SITE}/#organization`);
  await expect(page.getByRole("link", { name: "ابدأ القراءة الآن" })).toHaveAttribute("href", "/");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/about$/);

  await page.goto("/about/?from=legacy");
  await expect(page).toHaveURL(/\/about\?from=legacy$/);
  await expect(page.getByRole("heading", { name: /اكتشف عالماً من/ })).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`Home and About visual evidence at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const [path, name] of [["/", "home"], ["/about", "about"]]) {
      await page.goto(path);
      await expect(page.locator("#site-banner")).toBeVisible();
      await expect(
        path === "/"
          ? page.getByRole("heading", { name: "مميزة اليوم" })
          : page.getByRole("heading", { name: /اكتشف عالماً من/ })
      ).toBeVisible();
      await page.waitForLoadState("networkidle");
      if (SCREENS_DIR) await page.screenshot({ path: `${SCREENS_DIR}/${name}-${width}.png`, fullPage: true });
    }
  });
}

test("legacy client routes replace history, render Home, and preserve queries", async ({ page }) => {
  for (const path of ["/home", "/home/"]) {
    await page.goto(`${path}?from=legacy`);
    await expect(page).toHaveURL(/\/\?from=legacy$/);
    await expect(page.getByRole("heading", { name: "مميزة اليوم" })).toBeVisible();
  }
});


test("desktop and mobile Home links always target root with exact active state", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await page.goto("/about");
  // Desktop: the header's link (the bottom nav is hidden from 1024). Phone: the bottom nav's (the header's links are
  // hidden below 1024). The current page is marked with aria-current (the shell of Phase 0C).
  const home = page.getByRole("link", { name: "الرئيسية", exact: true });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home).not.toHaveAttribute("aria-current", "page");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home).not.toHaveAttribute("aria-current", "page");
  await home.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(home).toHaveAttribute("aria-current", "page");
});
