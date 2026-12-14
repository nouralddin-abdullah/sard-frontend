import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_FILTERS, activeChips, activeCount, isNarrowed, searchArgs, toggle } from "./search-filters.js";

const ALL = { sort: "Newest", genres: ["Fantasy", "Drama"], chapterRanges: ["Range_1_10"], completed: true };

test("searchArgs: the API's parameters (status Completed only when asked)", () => {
  assert.deepEqual(searchArgs(NO_FILTERS), { genres: [], chapterRanges: [], status: "", sortBy: "Relevance" });
  assert.deepEqual(searchArgs(ALL), {
    genres: ["Fantasy", "Drama"],
    chapterRanges: ["Range_1_10"],
    status: "Completed",
    sortBy: "Newest",
  });
});

test("activeCount and isNarrowed: the sort counts once it isn't the default, but doesn't narrow", () => {
  assert.equal(activeCount(NO_FILTERS), 0);
  assert.equal(activeCount({ ...NO_FILTERS, sort: "Newest" }), 1);
  assert.equal(isNarrowed({ ...NO_FILTERS, sort: "Newest" }), false);
  assert.equal(activeCount(ALL), 5);
  assert.equal(isNarrowed(ALL), true);
});

test("toggle adds or takes out", () => {
  assert.deepEqual(toggle(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggle(["a", "b"], "a"), ["b"]);
});

test("activeChips: one chip per filter, each removing only itself", () => {
  const chips = activeChips(ALL, (kind, value) => `${kind}:${value ?? ""}`);
  assert.deepEqual(
    chips.map((chip) => chip.label),
    ["sort:Newest", "completed:", "chapters:Range_1_10", "genre:Fantasy", "genre:Drama"]
  );
  assert.deepEqual(chips[0].without, { ...ALL, sort: "Relevance" });
  assert.deepEqual(chips[1].without, { ...ALL, completed: false });
  assert.deepEqual(chips[2].without, { ...ALL, chapterRanges: [] });
  assert.deepEqual(chips[3].without, { ...ALL, genres: ["Drama"] });
  assert.deepEqual(activeChips(NO_FILTERS, () => ""), []);
});
