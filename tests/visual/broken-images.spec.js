import { expect, test } from "@playwright/test";
import { ME, setSession } from "./fixtures/api.js";
import { BLOCKS, BOOK, readerApi, readerPath, readerState } from "./fixtures/reader.js";
import { ENTRIES, ENTRY_ID, NOVEL as WIKI_NOVEL, wikiApi, wikiState } from "./fixtures/wiki.js";
import { profileApi, profileState } from "./fixtures/profile.js";
import { LIST_ID, LISTS, memberApi, memberState } from "./fixtures/member.js";
import { VARIANTS, contextOptions, preparePage, screenshot, settle } from "./harness.js";

// Phase 7 removed main.jsx's global image error handler. Every picture the app draws handles its own failure; these
// are the ones that leaned on the old handler, now each with its own (a dead address is answered 404 here):
// - stored HTML rendered as it is, through hideBrokenImages (src/ui/hide-broken-images.js): an old chapter paragraph
//   with a picture among its words, and a wiki article; the failed <img> is hidden, the words stay;
// - a profile post's picture: left out (the post keeps its words or its novel);
// - a reading list's stored cover in its edit sheet: the empty cover's icon, and «تغيير الصورة» / «إزالة الصورة» stay.
// Nothing shows the browser's broken-image icon or the alt text in its place.

const TOKEN = "sard-auth-token";
const DEAD = "https://images.test/dead/";

test.use(contextOptions(VARIANTS[2]));

/** The harness's guard, with every picture under DEAD answered 404 (registered last, so asked first). */
const prepare = async (page, baseURL) => {
  const guard = await preparePage(page, baseURL);
  await page.route(`${DEAD}**`, (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "" }));
  return guard;
};

/** The console and the network are clean, but for the browser's own line about the 404s asked for here. */
const expectCleanBut404 = ({ errors, network }) => {
  expect(errors.filter((error) => !/status of 404/.test(error)), "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

/** Each <img> matching `selector`: whether it is hidden, and whether it failed (complete, no pixels). */
const images = (page, selector) =>
  page.locator(selector).evaluateAll((list) =>
    list.map((image) => ({ hidden: image.hidden, shown: image.getClientRects().length > 0, failed: image.complete && image.naturalWidth === 0 }))
  );

test("an old chapter paragraph whose picture is gone: the picture is hidden, its words stay", async ({ page, baseURL }) => {
  const guard = await prepare(page, baseURL);
  await readerApi(page, readerState());
  // BLOCKS with a paragraph stored before format v1: words, a picture among them, more words.
  const chapter = structuredClone(BLOCKS);
  chapter.paragraphs[4] = {
    ...chapter.paragraphs[4],
    content: `قبل الصورة <img src="${DEAD}old-map.webp" alt="خريطة قديمة"> وبعد الصورة.`,
  };
  await page.route(`https://api-sareed.runasp.net/api/novel/${BOOK.id}/chapter/${BLOCKS.id}`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(chapter) })
  );
  await page.goto(readerPath(BOOK, BLOCKS));
  await expect(page.locator("h1")).toHaveText(BLOCKS.title);
  const paragraph = page.locator(`[data-paragraph-id="${chapter.paragraphs[4].id}"]`);
  await expect(paragraph).toContainText("قبل الصورة");
  await expect(paragraph).toContainText("وبعد الصورة.");
  await expect.poll(() => images(page, `[data-paragraph-id="${chapter.paragraphs[4].id}"] img`)).toEqual([
    { hidden: true, shown: false, failed: true },
  ]);
  await screenshot(page, "phase7/broken-paragraph-picture-1440", { locator: paragraph, margin: 16 });
  expectCleanBut404(guard);
});

test("a wiki article whose picture is gone: the picture is hidden, the article reads on", async ({ page, baseURL }) => {
  const guard = await prepare(page, baseURL);
  const entries = ENTRIES.map((entry) => structuredClone(entry));
  const entry = entries.find((item) => item.id === ENTRY_ID);
  entry.articles[0].content = `<p>فقرة قبل الصورة.</p><p><img src="${DEAD}article.png" alt="رسم للشخصية"></p>${entry.articles[0].content}`;
  await wikiApi(page, wikiState({ entries }));
  await page.goto(`/novel/${WIKI_NOVEL.id}/wikipedia/${ENTRY_ID}`);
  await expect(page.locator("main h1")).toBeVisible();
  const prose = page.locator("[data-entry-prose]").first();
  await expect(prose).toContainText("فقرة قبل الصورة.");
  await expect.poll(() => images(page, `[data-entry-prose] img[src^="${DEAD}"]`)).toEqual([{ hidden: true, shown: false, failed: true }]);
  await screenshot(page, "phase7/broken-article-picture-1440", { locator: prose, margin: 16 });
  expectCleanBut404(guard);
});

test("a profile post whose picture is gone: the picture is left out, the other posts' pictures show", async ({ page, context, baseURL }) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await prepare(page, baseURL);
  const state = profileState();
  // Her third post is a picture only; the fifth has words and a picture that loads.
  state.posts[state.me.id][2].imageUrl = `${DEAD}post-3.jpg`;
  await profileApi(page, state);
  await page.goto(`/profile/${ME.userName}`);
  await expect(page.locator("main h1")).toBeVisible();
  await settle(page);
  await expect(page.locator(`img[src="${DEAD}post-3.jpg"]`)).toHaveCount(0);
  await expect(page.locator('img[src="https://images.test/post-5.jpg"]')).toBeVisible();
  expectCleanBut404(guard);
});

test("a reading list whose cover is gone: the page shows its novels' covers, the edit sheet the empty cover", async ({ page, context, baseURL }) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
  const guard = await prepare(page, baseURL);
  const lists = structuredClone(LISTS);
  lists[LIST_ID].coverImageUrl = `${DEAD}list.jpg`;
  await memberApi(page, memberState({ lists }));
  await page.goto(`/reading-list/${LIST_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await settle(page);
  await expect(page.locator(`main img[src="${DEAD}list.jpg"]`)).toHaveCount(0);

  await page.getByRole("button", { name: "تعديل القائمة" }).click();
  const sheet = page.getByRole("dialog", { name: "تعديل قائمة القراءة" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("img", { name: "معاينة غلاف القائمة" })).toHaveCount(0);
  // Still the list's cover: it can be changed or removed.
  await expect(sheet.getByRole("button", { name: "تغيير الصورة" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "إزالة الصورة" })).toBeVisible();
  await screenshot(page, "phase7/broken-list-cover-sheet-1440", { fullPage: false });
  expectCleanBut404(guard);
});
