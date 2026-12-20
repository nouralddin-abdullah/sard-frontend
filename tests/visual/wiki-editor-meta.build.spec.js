import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { ENTRY_ID, NOVEL, wikiApi, wikiState } from "./fixtures/wiki.js";
import { VARIANTS, contextOptions, preparePage } from "./harness.js";

// Phase 5C on a production build (the dev server's StrictMode drops react-helmet-async's tags): the wiki entry editor
// has its own title and noindex in every state, and no canonical (decision D10; public/_headers sends the same noindex
// for /novel/:novelId/wikipedia/:entityId/edit). It is not in the SEO golden (tests/seo-meta): nothing indexable changed.

const TOKEN = "sard-auth-token";
const EDIT = `/novel/${NOVEL.id}/wikipedia/${ENTRY_ID}/edit`;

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

test("the entry editor: its title and noindex while it loads, for the author, and for anyone else", async ({ page, context, baseURL }) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await preparePage(page, baseURL);
  let release;
  const state = await wikiApi(
    page,
    wikiState({
      author: true,
      relations: [],
      hold: {
        entry: new Promise((resolve) => {
          release = resolve;
        }),
      },
    })
  );
  await page.goto(EDIT);
  await expect(page.getByText("جارٍ تحميل المدخل…")).toBeAttached({ timeout: 20000 });
  await expectHead(page, "تعديل مدخل | سرد");
  release();
  await expect(page.locator("main h1")).toHaveText("سيف بن الحدّاد");
  await expectHead(page, "تعديل «سيف بن الحدّاد» | سرد");

  state.author = false;
  await page.goto(EDIT);
  await expect(page.locator("main h1")).toHaveText("الصفحة غير موجودة");
  await expectHead(page, "الصفحة غير موجودة | سرد");
  expect(guard.errors).toEqual([]);
  expect(guard.network.unmocked).toEqual([]);
  expect(guard.network.blocked).toEqual([]);
});
