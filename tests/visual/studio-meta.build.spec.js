import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { MISSING_ID, WORK_ID, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, expectClean, preparePage } from "./harness.js";

// Phase 5A on a production build (the dev server's StrictMode drops react-helmet-async's tags): the writer studio's
// pages have their own title and noindex, and no canonical (decision D10; public/_headers sends the same noindex for
// /dashboard* and /novel/create*). They are not in the SEO golden (tests/seo-meta): nothing indexable changed.

const TOKEN = "sard-auth-token";

/** The tags react-helmet-async manages: title, robots, canonical, og:url. */
const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.href),
    ogUrl: [...document.querySelectorAll('meta[property="og:url"]')].map((meta) => meta.content),
  }));

const expectHead = async (page, title) => {
  await expect.poll(() => head(page).then((tags) => tags.title)).toBe(title);
  const tags = await head(page);
  expect(tags.robots, "one robots tag").toEqual(["noindex"]);
  expect(tags.canonical).toEqual([]);
  expect(tags.ogUrl).toEqual([]);
};

test.use(contextOptions(VARIANTS[2]));

test("the studio's pages: their titles and noindex, no canonical", async ({ page, context, baseURL }) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await preparePage(page, baseURL);
  await studioApi(page, studioState());
  for (const [path, title, h1] of [
    ["/dashboard/works", "استوديو الكتابة | سرد", "لوحة التحكم الخاصة بأعمالك"],
    ["/novel/create", "رواية جديدة | سرد", "أنشئ قصتك القادمة"],
    [`/dashboard/works/${WORK_ID}/edit`, "إدارة «ظل الأمير» | سرد", "ظل الأمير"],
    [`/dashboard/works/${MISSING_ID}/edit`, "إدارة الرواية | سرد", "لم نعثر على هذا العمل"],
  ]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toHaveText(h1);
    await test.step(path, () => expectHead(page, title));
  }
  // The missing novel's 404 is the API's answer the page asked for.
  expect(guard.errors.filter((error) => !/status of 404/.test(error))).toEqual([]);
  expect(guard.network.unmocked).toEqual([]);
  expect(guard.network.blocked).toEqual([]);
});

test("a guest is sent to sign in", async ({ page, baseURL }) => {
  setSession({});
  const guard = await preparePage(page, baseURL);
  await studioApi(page, studioState());
  await page.goto("/dashboard/works");
  await expect(page).toHaveURL(/\/login$/);
  expectClean(guard);
});
