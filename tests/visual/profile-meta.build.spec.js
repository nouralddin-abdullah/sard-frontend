import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { MISSING_NAME, OLD_NAME, OTHER, profileApi, profileState } from "./fixtures/profile.js";
import { VARIANTS, contextOptions, expectClean, preparePage } from "./harness.js";

// The profile's head on a production build (the dev server's StrictMode drops react-helmet-async's tags), in the
// states tests/seo-meta.build.spec.js doesn't load (it checks an author's profile against the golden capture): the
// conditional «noindex, follow» of a member without a public novel and of a profile that doesn't exist (no canonical
// then), the canonical following a renamed member to the current name, and her own profile. The same tags as before the
// redesign (src/pages/profile/member/profile-state.js, profileMeta; Phase 3B's extra checks).

const TOKEN = "sard-auth-token";
const SITE = "https://www.sardnovels.com";

/** The tags react-helmet-async manages: title, robots, canonical, og:url, description. */
const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.href),
    ogUrl: [...document.querySelectorAll('meta[property="og:url"]')].map((meta) => meta.content),
    ogType: document.querySelector('meta[property="og:type"]')?.content ?? null,
    description: document.querySelector('meta[name="description"]')?.content ?? null,
  }));

const expectHead = async (page, expected) => {
  await expect.poll(() => head(page).then((tags) => tags.title)).toBe(expected.title);
  await expect.poll(() => head(page).then((tags) => tags.robots)).toEqual(expected.robots ? [expected.robots] : []);
  const tags = await head(page);
  expect(tags.canonical).toEqual(expected.canonical ?? []);
  expect(tags.ogUrl).toEqual(expected.canonical ?? []);
  expect(tags.ogType).toBe("profile");
  expect(tags.description).toBe(expected.description);
};

test.use(contextOptions(VARIANTS[2]));

test.beforeEach(() => setSession({}));

test("a member without a public novel: noindex, follow, with the canonical under their name", async ({ page, baseURL }) => {
  const guard = await preparePage(page, baseURL);
  await profileApi(page, profileState());
  await page.goto(`/profile/${OTHER.userName}`);
  await expect(page.locator("main h1")).toHaveText(OTHER.displayName);
  await expectHead(page, {
    title: `${OTHER.displayName} | سرد`,
    robots: "noindex, follow",
    canonical: [`${SITE}/profile/${OTHER.userName}`],
    description: "قارئ نهم للروايات التاريخية. أكتب مراجعاتي هنا كل أسبوع.",
  });
  expectClean(guard);
});

test("an old user name: the address and the canonical move to the current one", async ({ page, baseURL }) => {
  const guard = await preparePage(page, baseURL);
  await profileApi(page, profileState());
  await page.goto(`/profile/${OLD_NAME}?tab=my-works`);
  await expect(page).toHaveURL(new RegExp(`/profile/${OTHER.userName}\\?tab=my-works$`));
  await expectHead(page, {
    title: `${OTHER.displayName} | سرد`,
    robots: "noindex, follow",
    canonical: [`${SITE}/profile/${OTHER.userName}`],
    description: "قارئ نهم للروايات التاريخية. أكتب مراجعاتي هنا كل أسبوع.",
  });
  expectClean(guard);
});

test("a profile that doesn't exist: noindex, follow, and no canonical", async ({ page, baseURL }) => {
  const guard = await preparePage(page, baseURL);
  await profileApi(page, profileState());
  await page.goto(`/profile/${MISSING_NAME}`);
  await expect(page.locator("main h1")).toHaveText("المستخدم غير موجود");
  await expectHead(page, {
    title: `${MISSING_NAME} | سرد`,
    robots: "noindex, follow",
    description: `${MISSING_NAME} على سرد، منصة القراءة والكتابة العربية.`,
  });
  // The browser's own line about the 404.
  expect(guard.errors.filter((error) => !error.includes("status of 404"))).toEqual([]);
  expect(guard.network.unmocked).toEqual([]);
});

test("her own profile: her name as the title, the canonical, no robots", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await preparePage(page, baseURL);
  const state = await profileApi(page, profileState());
  await page.goto("/profile/layla-noor");
  await expect(page.locator("main h1")).toHaveText(state.me.displayName);
  await expectHead(page, {
    title: `${state.me.displayName} | سرد`,
    canonical: [`${SITE}/profile/layla-noor`],
    description: state.me.userBio,
  });
  expectClean(guard);
});
