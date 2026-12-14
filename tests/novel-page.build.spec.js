import { test, expect } from "@playwright/test";
import { EARLY, EMPTY, novelApi, novelPath, novelState } from "./visual/fixtures/novel-page.js";
import { preparePage } from "./visual/harness.js";
import { novelDescription, novelTitle } from "../src/utils/seo.js";

// The novel page's head in a production build (Phase 1B; the dev server drops react-helmet-async's tags): the title and
// description are the SEO worker's (novelTitle, novelDescription with `free`), the canonical is the API's slug encoded,
// a novel with nothing published is `noindex, follow` like the worker's page, and a slug with no novel behind it gets the
// not-found view with `noindex` and no canonical (docs/seo/spa-followups.md §1a, §5b). The golden values of the fixture
// novel itself are in tests/seo-meta.build.spec.js.

const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? null,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.getAttribute("content")),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute("href")),
    h1: [...document.querySelectorAll("h1")].map((h1) => h1.textContent.trim()),
  }));

test("early access: the worker's title and description (not «مجاناً»), indexable, the encoded canonical", async ({ page, baseURL }) => {
  await preparePage(page, baseURL);
  await novelApi(page, novelState());
  await page.goto(novelPath(EARLY));
  await expect(page.locator("main ol a")).not.toHaveCount(0);
  await expect.poll(async () => (await head(page)).title).toBe(novelTitle(EARLY));
  const meta = await head(page);
  expect(meta.description).toBe(novelDescription(EARLY, { free: false }));
  expect(meta.description).not.toContain("مجاناً");
  expect(meta.robots).toEqual([]);
  expect(meta.canonical).toEqual([`https://www.sardnovels.com${novelPath(EARLY)}`]);
  expect(meta.h1).toEqual([EARLY.title]);
});

test("nothing published: noindex, follow, as the worker serves it", async ({ page, baseURL }) => {
  await preparePage(page, baseURL);
  await novelApi(page, novelState());
  await page.goto(novelPath(EMPTY));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(EMPTY.title);
  await expect.poll(async () => (await head(page)).robots).toEqual(["noindex, follow"]);
  const meta = await head(page);
  expect(meta.title).toBe(novelTitle(EMPTY));
  expect(meta.description).toBe(novelDescription(EMPTY, { free: false }));
});

test("no novel by that slug (and no renamed one): the not-found view, noindex, no canonical", async ({ page, baseURL }) => {
  await preparePage(page, baseURL);
  await novelApi(page, novelState());
  await page.goto(`/novel/${encodeURIComponent("d4444-لا-توجد")}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("الرواية غير موجودة");
  await expect.poll(async () => (await head(page)).robots).toEqual(["noindex"]);
  const meta = await head(page);
  expect(meta.title).toBe("الرواية غير موجودة | سرد");
  expect(meta.canonical).toEqual([]);
  expect(meta.h1).toEqual(["الرواية غير موجودة"]);
});
