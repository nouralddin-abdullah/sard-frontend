// Unit tests for src/pages/work/studio/work-actions.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { publishedChapters, titleTyped, withVisibility, withoutWork } from "./work-actions.js";

test("titleTyped: the title as typed, Arabic folded, spaces and case aside", () => {
  assert.equal(titleTyped("ظل الأمير", "ظل الأمير"), true);
  assert.equal(titleTyped("  ظلّ   الامير ", "ظل الأمير"), true);
  assert.equal(titleTyped("مدينه الضباب", "مدينة الضباب"), true);
  assert.equal(titleTyped("the Prince", "The Prince"), true);
});

test("titleTyped: an emoji or a mark she can't type doesn't stop her; the letters still have to be there", () => {
  assert.equal(titleTyped("قلبي", "قلبي ♡"), true);
  assert.equal(titleTyped("عالم آخر", "عالم «آخر»!"), true);
  assert.equal(titleTyped("عالم", "عالم آخر"), false);
});

test("titleTyped: never for something else, an empty field or a blank title", () => {
  assert.equal(titleTyped("ظل", "ظل الأمير"), false);
  assert.equal(titleTyped("ظل الأميرة", "ظل الأمير"), false);
  assert.equal(titleTyped("", "ظل الأمير"), false);
  assert.equal(titleTyped("   ", "ظل الأمير"), false);
  assert.equal(titleTyped("", ""), false);
  assert.equal(titleTyped("", "   "), false);
  assert.equal(titleTyped(undefined, null), false);
  // A title of emoji alone: typing nothing doesn't match its empty letters.
  assert.equal(titleTyped("", "♡♡"), false);
  assert.equal(titleTyped("♡♡", "♡♡"), true);
});

test("publishedChapters: the loaded chapters' published ones, else the novel's count", () => {
  const chapters = [{ status: "Published" }, { status: "Draft" }, { status: "published" }, {}];
  assert.equal(publishedChapters({ chapterCount: 9 }, chapters), 2);
  assert.equal(publishedChapters({ chapterCount: 9 }, []), 0);
  assert.equal(publishedChapters({ chapterCount: 9 }, undefined), 9);
  assert.equal(publishedChapters({ chapterCount: "3" }, null), 3);
  assert.equal(publishedChapters({}, undefined), 0);
  assert.equal(publishedChapters({ chapterCount: -1 }, undefined), 0);
});

test("withVisibility: the novel hidden or published, the rest as it was", () => {
  const work = { id: "1", title: "ظل الأمير", isDraft: false };
  assert.deepEqual(withVisibility(work, true), { id: "1", title: "ظل الأمير", isDraft: true });
  assert.deepEqual(withVisibility({ ...work, isDraft: true }, false), work);
  assert.equal(work.isDraft, false, "the cached copy isn't changed in place");
  assert.equal(withVisibility(undefined, true), undefined);
});

test("withoutWork: her lists lose the deleted novel and count one fewer; anything else stays", () => {
  const data = {
    pageParams: [1, 2],
    pages: [
      { items: [{ id: "1" }, { id: "2" }], totalItemsCount: 3, totalPages: 2 },
      { items: [{ id: "3" }], totalItemsCount: 3, totalPages: 2 },
    ],
  };
  const next = withoutWork(data, "2");
  assert.deepEqual(next.pages.map((page) => page.items.map((item) => item.id)), [["1"], ["3"]]);
  assert.deepEqual(next.pages.map((page) => page.totalItemsCount), [2, 2]);
  assert.deepEqual(next.pageParams, [1, 2]);
  assert.equal(data.pages[0].items.length, 2, "the cached copy isn't changed in place");
  // Not in the list: the same object, so nothing re-renders.
  assert.equal(withoutWork(data, "9"), data);
  // A single novel or its chapters (other keys under "my-works") aren't lists.
  const work = { id: "2", title: "ظل الأمير" };
  assert.equal(withoutWork(work, "2"), work);
  const chapters = [{ id: "c1" }];
  assert.equal(withoutWork(chapters, "2"), chapters);
  assert.equal(withoutWork(undefined, "2"), undefined);
});
