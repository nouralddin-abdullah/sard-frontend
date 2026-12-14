// Unit tests for the novel page's early request (novel-early.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { peekEarly, takeEarly } from "./early-fetch.js";
import { EARLY_MAX_AGE_MS, heroPreload, novelSlugOf, novelUrl, startNovelEarly } from "./novel-early.js";

const BUCKET = "https://pub-2da766ccb48c485895ae36b58be35142.r2.dev";
const KEY = "novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f";
const NOVEL = { id: "3f9a2c71", slug: "3f9a2-ظل-الأمير", coverImageUrl: `${BUCKET}/${KEY}/960.webp` };

/** A fake window and document: fetch answers `answer(url)`; links appended to <head> are recorded. */
const fakePage = (pathname, answer) => {
  const fetched = [];
  const links = [];
  const win = {
    location: { pathname },
    fetch: async (url) => {
      fetched.push(url);
      return answer(url);
    },
  };
  const doc = {
    head: { appendChild: (link) => links.push(link) },
    createElement: () => {
      const attributes = {};
      return { attributes, setAttribute: (name, value) => (attributes[name] = value) };
    },
  };
  return { win, doc, fetched, links };
};
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("only a novel's own page: decoded slug, never /novel/create or a chapter", () => {
  assert.equal(novelSlugOf("/novel/3f9a2-%D8%B8%D9%84"), "3f9a2-ظل");
  assert.equal(novelSlugOf("/novel/3f9a2-ظل/"), "3f9a2-ظل");
  assert.equal(novelSlugOf("/novel/create"), null);
  assert.equal(novelSlugOf("/novel/3f9a2-ظل/chapter/x"), null);
  assert.equal(novelSlugOf("/novel/3f9a2/supporters"), null);
  assert.equal(novelSlugOf("/novel/%E0%A4%A"), null);
  assert.equal(novelSlugOf("/"), null);
  assert.equal(novelUrl("3f9a2-ظل #1"), "https://api-sareed.runasp.net/api/novel/3f9a2-%D8%B8%D9%84%20%231");
});

test("asks once, hands the answer to the page, and preloads the cover NovelCover shows", async (t) => {
  t.after(() => delete globalThis.window);
  const page = fakePage("/novel/3f9a2-%D8%B8%D9%84-%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D8%B1", () => ok(NOVEL));
  globalThis.window = page.win;
  startNovelEarly(page);
  startNovelEarly(page); // already asked: no second request
  assert.deepEqual(page.fetched, [novelUrl(NOVEL.slug)]);
  assert.deepEqual(await takeEarly(novelUrl(NOVEL.slug)), NOVEL);
  assert.equal(takeEarly(novelUrl(NOVEL.slug)), null);
  await settle();
  assert.equal(page.links.length, 1);
  const [link] = page.links;
  assert.equal(link.rel, "preload");
  assert.equal(link.as, "image");
  assert.deepEqual(link.attributes, {
    fetchpriority: "high",
    imagesrcset: heroPreload(NOVEL).srcset,
    imagesizes: "(min-width:1024px) 240px, 144px",
  });
  assert.match(link.attributes.imagesrcset, /^https:\/\/www\.sardnovels\.com\/cdn\/covers\//);
});

test("a 404 reaches the page as an error with its status, and nothing is preloaded", async (t) => {
  t.after(() => delete globalThis.window);
  const page = fakePage("/novel/abcde-old", () => ({ ok: false, status: 404, json: async () => ({}) }));
  globalThis.window = page.win;
  startNovelEarly(page);
  await assert.rejects(takeEarly(novelUrl("abcde-old")), (error) => error.status === 404);
  await settle();
  assert.deepEqual(page.links, []);
});

test("other pages ask for nothing", () => {
  const page = fakePage("/genre/fantasy", () => ok(NOVEL));
  startNovelEarly(page);
  assert.deepEqual(page.fetched, []);
  assert.equal(page.win.__sardEarly, undefined);
});

test("a legacy cover is preloaded by its one URL", () => {
  assert.deepEqual(heroPreload({ coverImageUrl: `${BUCKET}/covers/a b.jpg` }), { href: `${BUCKET}/covers/a%20b.jpg` });
  assert.equal(heroPreload({ coverImageUrl: null }), null);
});

// Phase 1B review (M1): an early answer must never stand in for the request that follows a review or a gift.

test("a novel the app has cached already is not asked for", () => {
  const page = fakePage("/novel/3f9a2-%D8%B8%D9%84", () => ok(NOVEL));
  const asked = [];
  startNovelEarly({ ...page, isCached: (slug) => (asked.push(slug), true) });
  assert.deepEqual(asked, ["3f9a2-ظل"]);
  assert.deepEqual(page.fetched, []);
  assert.equal(page.win.__sardEarly, undefined);
});

test("an answer nobody took is dropped: by takeEarly once too old, and by its timer", async (t) => {
  t.after(() => delete globalThis.window);
  const timers = [];
  const page = fakePage("/novel/3f9a2-%D8%B8%D9%84", () => ok(NOVEL));
  page.win.setTimeout = (fn, ms) => timers.push({ fn, ms });
  page.win.requestIdleCallback = () => {}; // the Intl warm-up: not part of this test
  globalThis.window = page.win;
  const url = novelUrl("3f9a2-ظل");
  startNovelEarly({ ...page, isCached: () => false });
  await settle();
  const until = page.win.__sardEarlyUntil[url];
  assert.ok(Math.abs(until - (Date.now() + EARLY_MAX_AGE_MS)) < 1000, "ten seconds after the answer came");
  // Until then it is there for the page's first request; after, it is not.
  assert.equal(peekEarly(url, until), page.win.__sardEarly[url]);
  assert.equal(peekEarly(url, until + 1), null);
  // takeEarly drops it then, and the caller asks the API.
  assert.equal(takeEarly(url, until + 1), null);
  assert.equal(page.win.__sardEarly[url], undefined);
  assert.equal(page.win.__sardEarlyUntil[url], undefined);

  // Asked again and never taken: the timer set when the answer came removes it.
  startNovelEarly({ ...page, isCached: () => false });
  await settle();
  const timer = timers.at(-1);
  assert.ok(timer.ms > EARLY_MAX_AGE_MS);
  timer.fn();
  assert.equal(page.win.__sardEarly[url], undefined);
  assert.equal(page.win.__sardEarlyUntil[url], undefined);
});

test("a request still on its way is never too old, and a taken one gets no time", async (t) => {
  t.after(() => delete globalThis.window);
  let answer;
  const page = fakePage("/novel/3f9a2-%D8%B8%D9%84", () => new Promise((resolve) => (answer = resolve)));
  globalThis.window = page.win;
  const url = novelUrl("3f9a2-ظل");
  startNovelEarly(page);
  await settle();
  const request = takeEarly(url, Date.now() + 10 * EARLY_MAX_AGE_MS);
  assert.ok(request, "a pending request is handed over whatever the clock says");
  answer(ok(NOVEL));
  assert.deepEqual(await request, NOVEL);
  await settle();
  assert.equal(page.win.__sardEarlyUntil[url], undefined);
});
