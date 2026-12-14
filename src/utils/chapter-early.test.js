// Unit tests for the chapter reader's early requests (chapter-early.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { takeEarly } from "./early-fetch.js";
import {
  EARLY_MAX_AGE_MS,
  chapterListUrl,
  chapterRouteOf,
  chapterUrl,
  readerNovelUrl,
  startChapterEarly,
  tokenOf,
} from "./chapter-early.js";

const NOVEL = { id: "3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84", slug: "3f9a2-ظل-الأمير" };
const CHAPTER_ID = "8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2";
const PATH = `/novel/${encodeURIComponent(NOVEL.slug)}/chapter/${CHAPTER_ID}`;

/** A fake window: fetch answers `answer(url, init)` and records each request with its headers. */
const fakePage = (pathname, answer, cookie = "") => {
  const fetched = [];
  const win = {
    location: { pathname },
    fetch: async (url, init) => {
      fetched.push({ url, headers: init?.headers ?? {} });
      return answer(url);
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms).unref(),
  };
  return { win, doc: { cookie }, fetched };
};
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const withWindow = async (win, run) => {
  globalThis.window = win;
  try {
    await run();
  } finally {
    delete globalThis.window;
  }
};

test("only the reader's route: the decoded slug and the chapter id", () => {
  assert.deepEqual(chapterRouteOf(PATH), { slug: NOVEL.slug, chapterId: CHAPTER_ID });
  assert.deepEqual(chapterRouteOf(`${PATH}/`), { slug: NOVEL.slug, chapterId: CHAPTER_ID });
  assert.equal(chapterRouteOf(`/novel/${NOVEL.slug}`), null);
  assert.equal(chapterRouteOf("/novel/x/supporters"), null);
  assert.equal(chapterRouteOf(`/novel/%E0%A4%A/chapter/${CHAPTER_ID}`), null);
  assert.equal(chapterRouteOf(`/novel/%20/chapter/${CHAPTER_ID}`), null);
  // Not a chapter id: the not-found view, nothing asked early.
  assert.equal(chapterRouteOf(`/novel/${NOVEL.slug}/chapter/1`), null);
});

test("the URLs are the hooks' own", () => {
  assert.equal(readerNovelUrl(NOVEL.slug), `https://api-sareed.runasp.net/api/novel/${encodeURIComponent(NOVEL.slug)}`);
  assert.equal(chapterUrl(NOVEL.id, CHAPTER_ID), `https://api-sareed.runasp.net/api/novel/${NOVEL.id}/chapter/${CHAPTER_ID}`);
  assert.equal(chapterListUrl(NOVEL.id), `https://api-sareed.runasp.net/api/novel/${NOVEL.id}/chapter`);
});

test("the token is read from the auth cookie", () => {
  assert.equal(tokenOf("a=1; sard-auth-token=abc%2Edef; b=2"), "abc.def");
  assert.equal(tokenOf("not-sard-auth-token=x"), null);
  assert.equal(tokenOf(""), null);
});

test("novel, then the chapter (with her token) and the list, each taken once by the hooks", async () => {
  const chapter = { id: CHAPTER_ID, title: "الفصل" };
  const page = fakePage(PATH, (url) => (url.endsWith("/chapter") ? ok([chapter]) : url.includes("/chapter/") ? ok(chapter) : ok(NOVEL)), "sard-auth-token=t0k");
  await withWindow(page.win, async () => {
    startChapterEarly({ win: page.win, doc: page.doc });
    await settle();
    await settle();
    assert.deepEqual(page.fetched.map((r) => r.url), [readerNovelUrl(NOVEL.slug), chapterUrl(NOVEL.id, CHAPTER_ID), chapterListUrl(NOVEL.id)]);
    assert.equal(page.fetched[0].headers.Authorization, "Bearer t0k");
    assert.equal(page.fetched[1].headers.Authorization, "Bearer t0k");
    assert.equal(page.fetched[2].headers.Authorization, undefined, "the list is public, as useGetNovelChapters asks for it");
    assert.deepEqual(await takeEarly(readerNovelUrl(NOVEL.slug)), NOVEL);
    assert.deepEqual(await takeEarly(chapterUrl(NOVEL.id, CHAPTER_ID)), chapter);
    assert.deepEqual(await takeEarly(chapterListUrl(NOVEL.id)), [chapter]);
    assert.equal(takeEarly(chapterUrl(NOVEL.id, CHAPTER_ID)), null, "handed over once");
  });
});

test("a cached novel goes straight to the chapter; cached chapters and lists aren't asked for", async () => {
  const page = fakePage(PATH, () => ok({}));
  await withWindow(page.win, async () => {
    startChapterEarly({ win: page.win, doc: page.doc, novelOf: () => NOVEL, chapterCached: () => true, listCached: () => false });
    await settle();
    assert.deepEqual(page.fetched.map((r) => r.url), [chapterListUrl(NOVEL.id)]);
  });
});

test("started twice (the early script, then the route), every request goes out once", async () => {
  const page = fakePage(PATH, (url) => (url.includes("/chapter") ? ok({}) : ok(NOVEL)));
  await withWindow(page.win, async () => {
    startChapterEarly({ win: page.win, doc: page.doc });
    startChapterEarly({ win: page.win, doc: page.doc });
    await settle();
    await settle();
    assert.equal(page.fetched.length, 3);
  });
});

test("a missing novel rejects with its status for the hook; nothing else is asked; no unhandled rejection", async () => {
  const page = fakePage(PATH, () => ({ ok: false, status: 404, json: async () => ({}) }));
  await withWindow(page.win, async () => {
    startChapterEarly({ win: page.win, doc: page.doc });
    await settle();
    assert.equal(page.fetched.length, 1);
    await assert.rejects(takeEarly(readerNovelUrl(NOVEL.slug)), (error) => error.status === 404);
  });
});

test("an answer nobody took expires after EARLY_MAX_AGE_MS", async () => {
  const page = fakePage(PATH, (url) => (url.includes("/chapter") ? ok({}) : ok(NOVEL)));
  await withWindow(page.win, async () => {
    startChapterEarly({ win: page.win, doc: page.doc });
    await settle();
    await settle();
    const url = chapterUrl(NOVEL.id, CHAPTER_ID);
    assert.ok(page.win.__sardEarlyUntil[url] <= Date.now() + EARLY_MAX_AGE_MS);
    assert.equal(takeEarly(url, Date.now() + EARLY_MAX_AGE_MS + 1), null, "too old: the page asks again");
  });
});

test("anywhere but the reader, nothing is asked", () => {
  const page = fakePage(`/novel/${NOVEL.slug}`, () => ok(NOVEL));
  assert.equal(startChapterEarly({ win: page.win, doc: page.doc }), null);
  assert.equal(page.fetched.length, 0);
});
