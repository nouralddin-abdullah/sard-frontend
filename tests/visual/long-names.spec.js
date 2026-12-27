import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { PUBLISHED_ID, chapterEditorApi, editorState } from "./fixtures/chapter-editor.js";
import { discoverApi, discoverState } from "./fixtures/discover.js";
import { LIST_ID, memberApi, memberState } from "./fixtures/member.js";
import { EARLY, NOVEL, novelApi, novelPath, novelState } from "./fixtures/novel-page.js";
import { OWNER, profileApi, profileState } from "./fixtures/profile.js";
import { BOOK, LONG as LONG_CHAPTER, readerApi, readerPath, readerState } from "./fixtures/reader.js";
import { contestApi, contestState } from "./fixtures/contests.js";
import { wikiApi, wikiState } from "./fixtures/wiki.js";
import { WORK_ID, studioApi, studioState } from "./fixtures/studio.js";
import { VARIANTS, contextOptions, expectClean, expectNoHorizontalScroll, preparePage, revealDeferred, screenshot, settle } from "./harness.js";

// Names as long as the rules allow (70 characters for a novel's and for a chapter's, src/pages/work/studio/novel-form.js
// and chapter-editor/chapter-draft.js), on every page that shows them, at 390 and 1440. Each page's own fixtures answer
// the API, with every name in them replaced. Tiles, rows and bars may cut a name (line-clamp, truncate); nothing may run
// out of its place or push the page wider, and a novel's page and a chapter's heading show the whole name.

/** Several words, and one very long word (letters held down, as people write them). 70 characters each. */
const NAMES = {
  words: "حكاية الأميرة التي عبرت صحراء الظلال السبع بحثا عن مدينة لا يذكرها أحد",
  word: "اشتقتلككككككككككككككككككككككككككككككككك يا أميرة المدينة المنسية للأبد",
};
const CHAPTERS = {
  words: "الفصل الثالث والعشرون: حين انطفأت مصابيح المدينة وعاد الغريب إلى بيتها",
  word: "الفصل الأخيرررررررررررررررررررررررررررررررررررر: عودة الغريب إلى البيت",
};

/** An API answer with its names replaced: a novel's, a chapter's, and the name quoted in a notification's sentence. */
const rename = (value, kind) => {
  if (Array.isArray(value)) return value.map((item) => rename(item, kind));
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [key, inner] of Object.entries(value)) {
    if (typeof inner !== "string") {
      out[key] = rename(inner, kind);
      continue;
    }
    if (key === "novelTitle") out[key] = NAMES[kind];
    else if (/chapterTitle$/i.test(key)) out[key] = CHAPTERS[kind];
    else if (key === "title") {
      const chapter = "paragraphs" in value || "paragraphsCount" in value || "sequence" in value || "isLocked" in value || "chapterNumber" in value || ("novelId" in value && !("slug" in value));
      const novel = !chapter && ("slug" in value || "coverImageUrl" in value || "genresList" in value);
      out[key] = novel ? NAMES[kind] : CHAPTERS[kind];
    } else if (key === "message") out[key] = inner.replace(/«[^»]*»/, `«${NAMES[kind]}»`);
    else out[key] = inner;
  }
  return out;
};

/** Every answer of the fixtures with its names replaced: call before preparePage. */
const longNames = (page, kind) => {
  const route = page.route.bind(page);
  page.route = (url, handler, options) =>
    route(url, (request, ...rest) => {
      const fulfill = request.fulfill.bind(request);
      request.fulfill = (answer) => {
        if (typeof answer?.body !== "string" || !/json/.test(answer.contentType ?? "")) return fulfill(answer);
        return fulfill({ ...answer, body: JSON.stringify(rename(JSON.parse(answer.body), kind)) });
      };
      return handler(request, ...rest);
    }, options);
};

const PAGES = [
  { name: "home", path: "/home", session: { reading: true }, api: [] },
  { name: "genre", path: "/genre/fantasy", api: [(page) => discoverApi(page, discoverState())] },
  { name: "completed", path: "/completed", api: [(page) => discoverApi(page, discoverState())] },
  { name: "search", path: "/search?q=%D8%B8%D9%84", api: [(page) => discoverApi(page, discoverState())] },
  { name: "novel", path: novelPath(NOVEL), api: [(page) => novelApi(page, novelState())] },
  { name: "chapter", path: readerPath(BOOK, LONG_CHAPTER), api: [(page) => readerApi(page, readerState())] },
  { name: "library", path: "/library", session: {}, api: [(page) => memberApi(page, memberState())] },
  { name: "list", path: `/reading-list/${LIST_ID}`, session: {}, api: [(page) => memberApi(page, memberState())] },
  { name: "notifications", path: "/notifications", session: {}, api: [(page) => memberApi(page, memberState())] },
  { name: "profile", path: `/profile/${OWNER.userName}?tab=my-works`, session: { author: true }, api: [(page) => profileApi(page, profileState())] },
  { name: "wallet", path: `/profile/${OWNER.userName}?tab=points`, session: { author: true }, api: [(page) => profileApi(page, profileState())] },
  { name: "studio", path: "/dashboard/works", session: { author: true }, api: [(page) => studioApi(page, studioState())] },
  { name: "work", path: `/dashboard/works/${WORK_ID}/edit`, session: { author: true }, api: [(page) => studioApi(page, studioState())] },
  { name: "work-details", path: `/dashboard/works/${WORK_ID}/edit`, tab: "details", session: { author: true }, api: [(page) => studioApi(page, studioState())] },
  { name: "work-early", path: `/dashboard/works/${WORK_ID}/edit`, tab: "early-access", session: { author: true }, api: [(page) => studioApi(page, studioState())] },
  { name: "supporters", path: `${novelPath(NOVEL)}/supporters`, api: [(page) => novelApi(page, novelState())] },
  { name: "wiki", path: `/novel/${NOVEL.id}/wikipedia`, api: [(page) => wikiApi(page, wikiState())] },
  { name: "contest", path: "/contests/im-special", session: { author: true }, api: [(page) => contestApi(page, contestState())] },
  { name: "chapter-list", path: readerPath(BOOK, LONG_CHAPTER), api: [(page) => readerApi(page, readerState())], act: async (page) => {
    await page.getByRole("button", { name: /الفصول/ }).first().click();
    await page.waitForTimeout(500);
  } },
  { name: "chapter-end", path: readerPath(BOOK, LONG_CHAPTER), api: [(page) => readerApi(page, readerState())], act: async (page) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
  } },
  { name: "suggest", path: "/genre/fantasy", api: [(page) => discoverApi(page, discoverState())], act: async (page) => {
    if (page.viewportSize().width < 600) {
      await page.goto("/search");
      await page.locator("main").getByRole("searchbox").fill("ظل");
    } else await page.locator("[data-site-header]").getByRole("combobox").fill("ظل");
    await page.waitForTimeout(900);
  } },
  { name: "gift", path: novelPath(EARLY), session: {}, api: [(page) => novelApi(page, novelState())], act: async (page) => {
    await page.getByRole("button", { name: "إرسال هدية" }).click();
    await page.waitForTimeout(700);
  } },
  { name: "work-menu", path: `/dashboard/works/${WORK_ID}/edit`, tab: "chapters", session: { author: true }, api: [(page) => studioApi(page, studioState())], act: async (page) => {
    await page.getByRole("button", { name: /^خيارات/ }).first().click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    await page.waitForTimeout(600);
  } },
  { name: "chapter-delete", path: `/dashboard/works/${WORK_ID}/edit`, tab: "chapters", session: { author: true }, api: [(page) => studioApi(page, studioState())], act: async (page) => {
    await page.getByRole("button", { name: `خيارات «${CHAPTERS.word}»` }).first().click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await page.waitForTimeout(600);
  } },
  { name: "profile-comments", path: `/profile/${OWNER.userName}?tab=comments`, session: { author: true }, api: [(page) => profileApi(page, profileState())] },
  { name: "editor", path: `/dashboard/works/${WORK_ID}/chapters/${PUBLISHED_ID}/edit`, session: { author: true }, api: [(page) => studioApi(page, studioState()), (page) => chapterEditorApi(page, editorState())] },
];

/** Where a name runs out of its place: its box out of its parent's, or its text out of a box that doesn't say it cuts. */
const runningOut = (page) =>
  page.evaluate((names) => {
    const found = new Set();
    for (const el of document.querySelectorAll("body *")) {
      const texts = [...el.childNodes].filter((node) => node.nodeType === 3 && names.some((name) => node.textContent.includes(name)));
      const box = el.getBoundingClientRect();
      if (!texts.length || !box.width || el.closest(".sr-only, .overflow-x-auto")) continue;
      const holder = el.parentElement.getBoundingClientRect();
      const style = getComputedStyle(el);
      const cuts = style.webkitLineClamp !== "none" || style.textOverflow === "ellipsis";
      const range = document.createRange();
      const wide = texts.some((node) => {
        range.selectNodeContents(node);
        return range.getBoundingClientRect().width > box.width + 1;
      });
      if (box.left < holder.left - 1 || box.right > holder.right + 1 || (wide && !cuts)) found.add(`${el.tagName} ${el.className}`);
    }
    return [...found];
  }, [...Object.values(NAMES), ...Object.values(CHAPTERS)]);

/** Opens one of PAGES with its names replaced by the `kind` of long ones. */
const open = async (page, context, baseURL, { path, session, api, tab, act }, kind) => {
  setSession(session ?? {});
  if (session) await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
  longNames(page, kind);
  const guard = await preparePage(page, baseURL);
  for (const answer of api) await answer(page);
  if (tab) await page.addInitScript((value) => sessionStorage.setItem("work-editor-active-tab", value), tab);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await revealDeferred(page);
  await settle(page);
  if (act) await act(page);
  return guard;
};

const pageNamed = (name) => PAGES.find((item) => item.name === name);

for (const variant of [VARIANTS[0], VARIANTS[3]]) {
  test.describe(`long names at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const item of PAGES) {
      test(`${item.name}: nothing runs out of its place`, async ({ page, context, baseURL }) => {
        const guard = await open(page, context, baseURL, item, "word");
        await screenshot(page, `long-${item.name}-${variant.name}`, { fullPage: !item.act });
        await expect(page.getByText(NAMES.word).or(page.getByText(CHAPTERS.word)).first(), "a long name is on the page").toBeAttached();
        expect(await runningOut(page)).toEqual([]);
        await expectNoHorizontalScroll(page);
        expect(await page.evaluate(() => window.innerWidth), "the page is as wide as the screen").toBe(variant.width);
        expectClean(guard);
      });
    }

    for (const kind of Object.keys(NAMES)) {
      test(`the whole name on a novel's page and over a chapter (${kind})`, async ({ page, context, baseURL }) => {
        await open(page, context, baseURL, pageNamed("novel"), kind);
        for (const [name, text] of [["novel", NAMES[kind]], ["chapter", CHAPTERS[kind]]]) {
          if (name === "chapter") {
            await readerApi(page, readerState());
            await page.goto(pageNamed(name).path);
          }
          const heading = page.locator("h1");
          await expect(heading).toHaveText(text);
          const cut = await heading.evaluate((h1) => h1.scrollHeight > h1.clientHeight + 4 || h1.scrollWidth > h1.clientWidth + 1);
          expect(cut, `${name}: cut`).toBe(false);
          await screenshot(page, `long-${name}-whole-${kind}-${variant.name}`, { fullPage: false });
        }
      });
    }

    test("the novel's form takes 70 characters and no more; the chapter's title shows all of its own", async ({ page, context, baseURL }) => {
      const create = { path: "/novel/create", session: { author: true }, api: pageNamed("studio").api };
      await open(page, context, baseURL, create, "words");
      const name = page.getByLabel("العنوان").first();
      await name.fill(`${NAMES.words}س`);
      await expect(name).toHaveValue(NAMES.words);
      await expect(page.getByText("70/70")).toBeVisible();
      await chapterEditorApi(page, editorState());
      await page.goto(pageNamed("editor").path);
      const title = page.getByLabel("عنوان الفصل");
      await expect(title).toHaveValue(CHAPTERS.words);
      expect(await title.evaluate((field) => field.scrollHeight <= field.clientHeight + 1)).toBe(true);
    });
  });
}
