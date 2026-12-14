// Unit tests for src/pages/home/home-composition.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTINUE_COUNT,
  FEATURED_COUNT,
  PICKS_COUNT,
  TRENDING_COUNT,
  TRENDING_PAGE_SIZE,
  continueReading,
  dailyFeatured,
  featuredDay,
  featuredIds,
  featuredPool,
  guestHome,
  newShelf,
  picks,
  rail,
  trendingShelf,
} from "./home-composition.js";

const novel = (n, extra = {}) => ({ id: `n${n}`, slug: `s${n}`, title: `رواية ${n}`, ...extra });
const list = (from, to, extra) => Array.from({ length: to - from + 1 }, (_, i) => novel(from + i, extra));
const ids = (novels) => novels.map((item) => item.id);

const TRENDING = list(1, 26);
const NEW = list(101, 112);
const DAY = featuredDay(Date.UTC(2026, 11, 14, 12));

test("one trending request feeds the featured novels, the picks and the trending shelf", () => {
  assert.equal(TRENDING_PAGE_SIZE, 26);
  const { featured, picks: chosen } = guestHome({ trending: TRENDING, newArrivals: NEW, day: DAY });
  const shelf = trendingShelf({ trending: TRENDING, picks: chosen, exclude: featuredIds(featured) });
  assert.equal(chosen.length, PICKS_COUNT);
  assert.ok(shelf.length >= TRENDING_COUNT - FEATURED_COUNT, `the trending shelf keeps ${shelf.length}`);
});

test("the featured day turns at midnight in Riyadh (UTC+3)", () => {
  const before = featuredDay(Date.UTC(2026, 11, 13, 20, 59));
  const after = featuredDay(Date.UTC(2026, 11, 13, 21, 0));
  assert.equal(after - before, 1);
  assert.equal(featuredDay(Date.UTC(2026, 11, 13, 9)), before);
});

test("six featured novels, the same all day, another set the next day", () => {
  const today = dailyFeatured({ trending: TRENDING, newArrivals: NEW }, DAY);
  assert.equal(today.length, FEATURED_COUNT);
  assert.deepEqual(dailyFeatured({ trending: TRENDING, newArrivals: NEW }, DAY), today);
  const tomorrow = dailyFeatured({ trending: TRENDING, newArrivals: NEW }, DAY + 1);
  assert.notDeepEqual(ids(tomorrow.map((item) => item.novel)), ids(today.map((item) => item.novel)));
  // Each novel once.
  assert.equal(new Set(featuredIds(today)).size, today.length);
});

test("the buckets take turns, and the one that starts changes with the day", () => {
  const rated = TRENDING.map((item, i) => (i % 5 === 0 ? { ...item, totalAverageScore: 4.6, reviewCount: 2 } : item));
  const firsts = new Set();
  for (let day = DAY; day < DAY + 8; day += 1) {
    const featured = dailyFeatured({ trending: rated, newArrivals: NEW }, day);
    const reasons = featured.map((item) => item.reason);
    assert.deepEqual(new Set(reasons), new Set(["trending", "new", "rising", "topRated"]), `day ${day}: ${reasons}`);
    firsts.add(reasons[0]);
  }
  assert.ok(firsts.size >= 3, `the first card's bucket varies: ${[...firsts]}`);
});

test("the pool: the top eight, the rest of trending (rising), the new arrivals, the best rated of both", () => {
  const rated = [novel(1, { totalAverageScore: 4.2, reviewCount: 1 }), novel(2, { totalAverageScore: 4.9, reviewCount: 3 }), novel(3, { totalAverageScore: 5, reviewCount: 0 }), ...list(4, 12)];
  const pool = featuredPool({ trending: rated, newArrivals: [novel(101, { totalAverageScore: 4.5, reviewCount: 1 })] });
  assert.deepEqual(ids(pool.trending), ["n1", "n2", "n3", "n4", "n5", "n6", "n7", "n8"]);
  assert.deepEqual(ids(pool.rising), ["n9", "n10", "n11", "n12"]);
  assert.deepEqual(ids(pool.new), ["n101"]);
  // A score with no review behind it doesn't count.
  assert.deepEqual(ids(pool.topRated), ["n2", "n101", "n1"]);
});

test("a small catalogue still features what it has, each once", () => {
  const featured = dailyFeatured({ trending: list(1, 3), newArrivals: [novel(2), novel(50)] }, DAY);
  assert.deepEqual(new Set(featuredIds(featured)), new Set(["n1", "n2", "n3", "n50"]));
  assert.deepEqual(dailyFeatured({ trending: [], newArrivals: [] }, DAY), []);
});

test("the shelves leave out the day's featured novels", () => {
  const { featured, picks: chosen } = guestHome({ trending: TRENDING, newArrivals: NEW, day: DAY });
  const exclude = featuredIds(featured);
  const shelf = trendingShelf({ trending: TRENDING, picks: chosen, exclude });
  const fresh = newShelf({ newArrivals: NEW, exclude });
  for (const id of exclude) {
    assert.ok(!ids(chosen).includes(id), `${id} not in the picks`);
    assert.ok(!ids(shelf).includes(id), `${id} not on the trending shelf`);
    assert.ok(!ids(fresh).includes(id), `${id} not on the new shelf`);
  }
  // Nothing on the trending list is lost: every novel is featured, picked or on the shelf.
  const shown = new Set([...exclude, ...ids(chosen), ...ids(shelf)]);
  for (const item of TRENDING.slice(0, 20)) assert.ok(shown.has(item.id), `${item.id} is on the page`);
});

test("recommendations come first in the picks; her reading and the featured novels are left out", () => {
  const recommended = [novel(201), novel(1), novel(202), novel(203)];
  const chosen = picks({ trending: TRENDING, recommended, reading: ["n202", "n3"], exclude: ["n1", "n2"] });
  assert.deepEqual(ids(chosen), ["n201", "n203", "n4", "n5", "n6", "n7", "n8", "n9", "n10", "n11"]);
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
