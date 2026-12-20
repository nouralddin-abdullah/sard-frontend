import { expect, test } from "@playwright/test";
import { contestApi, contestState } from "./fixtures/contests.js";
import { VARIANTS, contextOptions, expectClean, preparePage } from "./harness.js";

// The head of the competition page on a production build (the dev server's StrictMode drops react-helmet-async's
// tags), in the states tests/seo-meta (one fixture, the production competition) doesn't cover: the tags are the same
// whatever the state (the name from the API), and a competition that doesn't exist says so, noindex, with no canonical.

const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.href),
    description: document.querySelector('meta[name="description"]')?.content ?? null,
  }));

test.use(contextOptions(VARIANTS[2]));

for (const competition of ["upcoming", "open", "judging", "endedWinners"]) {
  test(`/contests/im-special (${competition}): the same tags as before`, async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await contestApi(page, contestState({ competition }));
    await page.goto("/contests/im-special");
    await expect(page.getByRole("heading", { level: 1, name: "انا مميز" })).toBeVisible();
    await expect.poll(() => head(page).then((tags) => tags.title)).toBe("مسابقة انا مميز | سرد");
    expect(await head(page)).toEqual({
      title: "مسابقة انا مميز | سرد",
      // noindex, follow, as public/_headers says for /contests/* (SEO S4b: the rendered page and the header agree).
      robots: ["noindex, follow"],
      canonical: ["https://www.sardnovels.com/contests/im-special"],
      description: "مسابقة الكتابة «أنا مميز» على سرد: الشروط والجوائز والروايات المشاركة.",
    });
    expectClean(guard);
  });
}

test("a competition that doesn't exist: its title, noindex, no canonical", async ({ page, baseURL }) => {
  const guard = await preparePage(page, baseURL);
  await contestApi(page, contestState({ notFound: true }));
  await page.goto("/contests/im-special");
  await expect(page.getByRole("heading", { level: 1, name: "المسابقة غير موجودة" })).toBeVisible();
  await expect.poll(() => head(page).then((tags) => tags.title)).toBe("المسابقة غير موجودة | سرد");
  const tags = await head(page);
  expect(tags.robots).toEqual(["noindex"]);
  expect(tags.canonical).toEqual([]);
  // The 404 answer is logged by the browser; nothing else.
  expect(guard.errors.filter((error) => !/status of 404/.test(error))).toEqual([]);
  expect(guard.network.unmocked).toEqual([]);
});
