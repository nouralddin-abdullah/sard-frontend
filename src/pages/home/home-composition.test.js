// Unit tests for src/pages/home/home-composition.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTINUE_COUNT,
  PICKS_COUNT,
  TRENDING_COUNT,
  TRENDING_PAGE_SIZE,
  continueReading,
  featured,
  picks,
  rail,
  trendingShelf,
} from "./home-composition.js";

const novel = (n) => ({ id: `n${n}`, slug: `s${n}`, title: `رواية ${n}` });
const list = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => novel(from + i));
const ids = (novels) => novels.map((item) => item.id);

test("one trending request feeds the hero, the picks and the trending shelf", () => {
  assert.equal(TRENDING_PAGE_SIZE, 26);
  assert.equal(PICKS_COUNT + TRENDING_COUNT + 1, TRENDING_PAGE_SIZE);
});

test("the featured novel is the top trending novel that can be opened", () => {
  assert.equal(featured([{ id: "x", slug: "" }, novel(2), novel(3)]).id, "n2");
  assert.equal(featured([]), null);
  assert.equal(featured(undefined), null);
});

test("a guest's picks are the trending list after the featured novel; the shelf takes the next fifteen", () => {
  const trending = list(1, 26);
  const hero = featured(trending);
  const chosen = picks({ trending, hero });
  assert.deepEqual(ids(chosen), ids(list(2, 11)));
  assert.deepEqual(ids(trendingShelf({ trending, picks: chosen, hero })), ids(list(12, 26)));
});

test("recommendations come first; the novels she is reading and the hero are left out", () => {
  const trending = list(1, 26);
  const hero = featured(trending);
  const recommended = [novel(101), novel(1), novel(102), novel(103)];
  const chosen = picks({ trending, recommended, reading: ["n102", "n3"], hero });
  assert.deepEqual(ids(chosen), ["n101", "n103", "n2", "n4", "n5", "n6", "n7", "n8", "n9", "n10"]);
  // The trending shelf shows what the picks don't, so every one of the week's top six stays on the page.
  const shelf = trendingShelf({ trending, picks: chosen, hero });
  assert.deepEqual(ids(shelf).slice(0, 2), ["n3", "n11"]);
  for (const top of list(1, 6)) {
    assert.ok([hero, ...chosen, ...shelf].some((item) => item.id === top.id), `${top.id} is on the page`);
  }
});

test("every one of the week's top six is on the page whatever the recommendations", () => {
  const trending = list(1, 26);
  const hero = featured(trending);
  const chosen = picks({ trending, recommended: list(200, 215), hero });
  const shelf = trendingShelf({ trending, picks: chosen, hero });
  assert.equal(chosen.length, PICKS_COUNT);
  assert.equal(shelf.length, TRENDING_COUNT);
  for (const top of list(1, 6)) {
    assert.ok([hero, ...chosen, ...shelf].some((item) => item.id === top.id), `${top.id} is on the page`);
  }
});

test("lists never repeat a novel and skip novels without a slug", () => {
  assert.deepEqual(ids(rail([novel(1), novel(1), { id: "n2", slug: null }, novel(3)], 10)), ["n1", "n3"]);
  assert.deepEqual(ids(rail(list(1, 30), 12)), ids(list(1, 12)));
  assert.deepEqual(rail(null, 5), []);
});

test("continue reading keeps novels with a chapter to open, newest first, ten at most", () => {
  const item = (n, extra = {}) => ({ novelId: `n${n}`, slug: `s${n}`, lastReadChapterId: `c${n}`, totalChapters: 5, ...extra });
  const library = [
    item(1),
    item(2, { totalChapters: 0 }),
    item(3, { lastReadChapterId: null }),
    item(4, { slug: "" }),
    item(1),
    ...Array.from({ length: 12 }, (_, i) => item(10 + i)),
  ];
  const rows = continueReading(library);
  assert.equal(rows.length, CONTINUE_COUNT);
  assert.deepEqual(rows.slice(0, 2).map((row) => row.novelId), ["n1", "n10"]);
  assert.deepEqual(continueReading(undefined), []);
});
