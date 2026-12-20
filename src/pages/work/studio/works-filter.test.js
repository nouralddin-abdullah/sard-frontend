// Unit tests for src/pages/work/studio/works-filter.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterOptions, filterWorks, isHidden, workStatus } from "./works-filter.js";

const work = (id, title, status, isDraft = false) => ({ id, title, status, isDraft });
const WORKS = [
  work("1", "ظل الأمير", "Ongoing"),
  work("2", "مدينة الضباب", "Completed"),
  work("3", "أسرار القلعة", "Ongoing", true),
];

test("workStatus and isHidden: the API's status when known, isDraft as hidden", () => {
  assert.equal(workStatus(WORKS[0]), "Ongoing");
  assert.equal(workStatus(work("x", "", "Hiatus")), "Hiatus");
  assert.equal(workStatus(work("x", "", "Archived")), null);
  assert.equal(isHidden(WORKS[2]), true);
  assert.equal(isHidden(WORKS[0]), false);
});

test("filterOptions: all, ongoing and completed always; hiatus and hidden only when a work is one", () => {
  assert.deepEqual(filterOptions([WORKS[0]]), ["all", "Ongoing", "Completed"]);
  assert.deepEqual(filterOptions(WORKS), ["all", "Ongoing", "Completed", "hidden"]);
  assert.deepEqual(filterOptions([...WORKS, work("4", "", "Hiatus")]), ["all", "Ongoing", "Completed", "Hiatus", "hidden"]);
});

test("filterWorks: by chip and by title, Arabic folded", () => {
  assert.deepEqual(filterWorks(WORKS).map((w) => w.id), ["1", "2", "3"]);
  assert.deepEqual(filterWorks(WORKS, { filter: "Ongoing" }).map((w) => w.id), ["1", "3"]);
  assert.deepEqual(filterWorks(WORKS, { filter: "Completed" }).map((w) => w.id), ["2"]);
  assert.deepEqual(filterWorks(WORKS, { filter: "hidden" }).map((w) => w.id), ["3"]);
  // «اسرار» finds «أسرار» (hamza folded); spaces around the term don't matter.
  assert.deepEqual(filterWorks(WORKS, { search: " اسرار " }).map((w) => w.id), ["3"]);
  assert.deepEqual(filterWorks(WORKS, { filter: "Completed", search: "ظل" }), []);
});
