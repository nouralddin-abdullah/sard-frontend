import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { LISTS, LIST_ID, OTHER_LIST_ID, PRIVATE_LIST_ID, memberApi, memberState } from "./fixtures/member.js";
import { contextOptions, expectClean, preparePage, VARIANTS } from "./harness.js";

// The head of the Phase 3A member pages on a production build (the dev server's StrictMode drops react-helmet-async's
// tags): /library and /notifications are noindex, reading lists noindex, follow, as public/_headers sends them, in
// every state of the page (DS §16, decision D10). These pages are not in tests/seo-meta (they are not indexable); this
// keeps their tags in line with the headers.

const TOKEN = "sard-auth-token";

/** The tags react-helmet-async manages: title, robots, canonical, og:url. */
const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.href),
    ogUrl: [...document.querySelectorAll('meta[property="og:url"]')].map((meta) => meta.content),
    description: document.querySelector('meta[name="description"]')?.content ?? null,
  }));

const expectHead = async (page, expected) => {
  await expect.poll(() => head(page).then((tags) => tags.title)).toBe(expected.title);
  const tags = await head(page);
  expect(tags.robots, "one robots tag").toEqual([expected.robots]);
  expect(tags.canonical).toEqual(expected.canonical ?? []);
  expect(tags.ogUrl).toEqual(expected.canonical ?? []);
  if (expected.description) expect(tags.description).toBe(expected.description);
};

test.use(contextOptions(VARIANTS[2]));

for (const signedIn of [false, true]) {
  test.describe(signedIn ? "a member" : "a guest", () => {
    test.beforeEach(async ({ context, baseURL }) => {
      setSession({});
      if (signedIn) await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
    });

    test("/library and /notifications: their title and noindex", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await memberApi(page, memberState());
      await page.goto("/library");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectHead(page, { title: "مكتبتي | سرد", robots: "noindex" });
      await page.goto("/notifications");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectHead(page, { title: "الإشعارات | سرد", robots: "noindex" });
      expectClean(guard);
    });

    test("a reading list: noindex, follow at both addresses, with the list's canonical", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await memberApi(page, memberState());
      const list = LISTS[LIST_ID];
      const expected = {
        title: `${list.name} - قائمة قراءة | سرد`,
        robots: "noindex, follow",
        canonical: [`https://www.sardnovels.com/reading-list/${LIST_ID}`],
        description: "روايات قرأتها في ليلة واحدة ولم أستطع تركها. أنصح بها لكل من يحب الفانتازيا والمغامرة.",
      };
      await page.goto(`/reading-list/${LIST_ID}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(list.name);
      await expectHead(page, expected);
      await page.goto(`/profile/${list.ownerUserName}/list/${LIST_ID}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(list.name);
      await expectHead(page, expected);
      expectClean(guard);
    });
  });
}

test("a reading list that isn't there, private or failed: still noindex, follow, without a canonical", async ({ page, context, baseURL }) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await preparePage(page, baseURL);
  const state = await memberApi(page, memberState());
  await page.goto("/reading-list/7a1c2e3f-0000-4000-8000-0000000000ff");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("القائمة غير موجودة");
  await expectHead(page, { title: "القائمة غير موجودة | سرد", robots: "noindex, follow" });
  await page.goto(`/reading-list/${PRIVATE_LIST_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("هذه القائمة خاصة");
  await expectHead(page, { title: "قائمة خاصة | سرد", robots: "noindex, follow" });
  state.fail.add("list");
  await page.goto(`/reading-list/${OTHER_LIST_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("قائمة القراءة", { timeout: 20000 });
  await expectHead(page, { title: "قائمة القراءة | سرد", robots: "noindex, follow" });
  expect(guard.errors.filter((error) => !/status of (403|404|503)/.test(error))).toEqual([]);
});
