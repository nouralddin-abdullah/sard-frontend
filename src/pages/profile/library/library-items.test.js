import { test } from "node:test";
import assert from "node:assert/strict";
import { canContinue, continueFirst, continueHref, percentOf, uniqueEntries } from "./library-items.js";

const entry = (overrides = {}) => ({
  novelId: "n1",
  slug: "3f9a2-ظل-الأمير",
  lastReadChapterId: "c1",
  totalChapters: 12,
  progressPercentage: 25,
  ...overrides,
});

test("«أكمل القراءة» opens the chapter she stopped at, or the novel when it has no chapter left", () => {
  assert.equal(continueHref(entry()), "/novel/3f9a2-ظل-الأمير/chapter/c1");
  assert.equal(continueHref(entry({ totalChapters: 0 })), "/novel/3f9a2-ظل-الأمير");
  assert.equal(continueHref(entry({ lastReadChapterId: null })), "/novel/3f9a2-ظل-الأمير");
  assert.equal(canContinue(null), false);
});

test("progress is a whole percentage between 0 and 100", () => {
  assert.equal(percentOf(entry({ progressPercentage: 33.333 })), 33);
  assert.equal(percentOf(entry({ progressPercentage: 99.6 })), 100);
  assert.equal(percentOf(entry({ progressPercentage: 140 })), 100);
  assert.equal(percentOf(entry({ progressPercentage: -3 })), 0);
  assert.equal(percentOf(entry({ progressPercentage: null })), 0);
});

test("the first novel she can go on with comes first", () => {
  const items = [entry({ novelId: "a", totalChapters: 0 }), entry({ novelId: "b" }), entry({ novelId: "c" })];
  assert.equal(continueFirst(items).novelId, "b");
  assert.equal(continueFirst([entry({ totalChapters: 0 })]), null);
  assert.equal(continueFirst(undefined), null);
});

test("entries repeated across pages are listed once", () => {
  const pages = [{ items: [entry({ novelId: "a" }), entry({ novelId: "b" })] }, { items: [entry({ novelId: "b" }), entry({ novelId: "c" })] }, null];
  assert.deepEqual(uniqueEntries(pages).map((item) => item.novelId), ["a", "b", "c"]);
});
