// Unit tests for src/pages/work/studio/chapter-list.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canReorder,
  chapterCounts,
  chapterKind,
  chapterTimeline,
  mergeOrder,
  moveItem,
  normalizeChapters,
  orderedBy,
  sameOrder,
  visibleChapters,
} from "./chapter-list.js";

const NOW = Date.parse("2026-12-14T12:00:00Z");
const chapter = (id, title, extra = {}) => ({
  id,
  title,
  status: "Published",
  createdAt: "2026-12-01T10:00:00",
  publishedAt: "2026-12-01T10:00:00Z",
  ...extra,
});
const ONE = chapter("c1", "الفصل الأول: البداية");
const TWO = chapter("c2", "الفصل الثاني: عودة الظِّل", { publishedAt: "2026-12-10T10:00:00Z" });
const DRAFT = chapter("c3", "مسودة الفصل الثالث", { status: "Draft", publishedAt: null, createdAt: "2026-12-12T09:00:00" });
const SCHEDULED = chapter("c4", "الفصل الرابع", {
  status: "Draft",
  publishedAt: null,
  publishAt: "2026-12-20T18:00:00Z",
  createdAt: "2026-12-05T09:00:00",
});
const LIST = [ONE, TWO, DRAFT, SCHEDULED];

test("normalizeChapters: an array, or a page's items", () => {
  assert.deepEqual(normalizeChapters(LIST), LIST);
  assert.deepEqual(normalizeChapters({ items: [ONE] }), [ONE]);
  assert.deepEqual(normalizeChapters(null), []);
});

test("chapterKind and chapterCounts: a scheduled draft is counted once, as scheduled", () => {
  assert.equal(chapterKind(ONE), "published");
  assert.equal(chapterKind(DRAFT), "draft");
  assert.equal(chapterKind(SCHEDULED), "scheduled");
  assert.deepEqual(chapterCounts(LIST), { total: 4, published: 2, scheduled: 1, drafts: 1 });
});

test("visibleChapters: filter, Arabic-folded search, newest first, each keeping its place in her order", () => {
  assert.deepEqual(
    visibleChapters(LIST).map((entry) => entry.index),
    [0, 1, 2, 3]
  );
  assert.deepEqual(
    visibleChapters(LIST, { filter: "published" }).map((entry) => entry.chapter.id),
    ["c1", "c2"]
  );
  // Drafts include the scheduled one: it is a draft until it comes out.
  assert.deepEqual(
    visibleChapters(LIST, { filter: "draft" }).map((entry) => entry.chapter.id),
    ["c3", "c4"]
  );
  // «الظل» finds «الظِّل» (tashkeel folded); «مسوده» finds «مسودة» (ta marbuta).
  assert.deepEqual(
    visibleChapters(LIST, { search: "الظل" }).map((entry) => [entry.chapter.id, entry.index]),
    [["c2", 1]]
  );
  assert.deepEqual(
    visibleChapters(LIST, { search: "مسوده" }).map((entry) => entry.chapter.id),
    ["c3"]
  );
  // Newest first: a draft by when it was written, a chapter by when it came out.
  assert.deepEqual(
    visibleChapters(LIST, { sort: "recent" }).map((entry) => entry.chapter.id),
    ["c3", "c2", "c4", "c1"]
  );
});

test("canReorder: only the whole list in her order", () => {
  assert.equal(canReorder({ filter: "all", search: "", sort: "sequence" }), true);
  assert.equal(canReorder({ filter: "draft", search: "", sort: "sequence" }), false);
  assert.equal(canReorder({ filter: "all", search: " ظل ", sort: "sequence" }), false);
  assert.equal(canReorder({ filter: "all", search: "  ", sort: "sequence" }), true);
  assert.equal(canReorder({ filter: "all", search: "", sort: "recent" }), false);
});

test("moveItem: moves one item; out of range leaves the list as it is", () => {
  assert.deepEqual(moveItem(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveItem(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
  const list = ["a", "b"];
  assert.equal(moveItem(list, 0, 0), list);
  assert.equal(moveItem(list, 0, 2), list);
  assert.equal(moveItem(list, -1, 0), list);
});

test("sameOrder, mergeOrder and orderedBy", () => {
  assert.equal(sameOrder(["a", "b"], ["a", "b"]), true);
  assert.equal(sameOrder(["a", "b"], ["b", "a"]), false);
  assert.deepEqual(mergeOrder(null, ["a", "b"]), ["a", "b"]);
  // A chapter deleted meanwhile leaves her order; a new one joins at the end.
  assert.deepEqual(mergeOrder(["c", "b", "a"], ["a", "b", "d"]), ["b", "a", "d"]);
  assert.deepEqual(mergeOrder(["c", "b", "a"], ["a", "b", "c", "d"]), ["c", "b", "a", "d"]);
  assert.deepEqual(mergeOrder(["b", "a", "x"], ["a", "b"]), ["b", "a"]);
  assert.deepEqual(
    orderedBy(LIST, ["c4", "c1", "missing"]).map((item) => item.id),
    ["c4", "c1"]
  );
});

test("chapterTimeline: a schedule to come, one due, a dated chapter and an undated one", () => {
  assert.deepEqual(chapterTimeline(SCHEDULED, NOW), { kind: "scheduled", at: "2026-12-20T18:00:00.000Z" });
  assert.deepEqual(chapterTimeline({ ...SCHEDULED, publishAt: "2026-12-14T11:59:00Z" }, NOW), { kind: "due" });
  assert.deepEqual(chapterTimeline(TWO, NOW), { kind: "dated", at: "2026-12-10T10:00:00.000Z", label: "نُشر" });
  assert.deepEqual(chapterTimeline(DRAFT, NOW), { kind: "dated", at: "2026-12-12T09:00:00.000Z", label: "أُنشئ" });
  assert.deepEqual(chapterTimeline({ id: "x", status: "Draft" }, NOW), { kind: "none" });
});
