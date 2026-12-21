import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SORTING, RANKED_SORTINGS, SORTINGS, completedFrom, emptyView, genreParams, pageFrom, sameParams } from "./genre-params.js";

test("pageFrom: a whole number from 1, anything else page 1", () => {
  assert.equal(pageFrom("2"), 2);
  assert.equal(pageFrom("12"), 12);
  assert.equal(pageFrom("3abc"), 3); // parseInt, as the page read it before the redesign
  for (const value of [null, undefined, "", "0", "-2", "abc", "NaN"]) assert.equal(pageFrom(value), 1, String(value));
});

test("completedFrom: true, false or both", () => {
  assert.equal(completedFrom("true"), true);
  assert.equal(completedFrom("false"), false);
  for (const value of [null, "", "yes", "1", "TRUE"]) assert.equal(completedFrom(value), null, String(value));
});

test("genreParams: the defaults are left out, in the order the page always wrote them", () => {
  assert.equal(genreParams({ page: 1, sorting: DEFAULT_SORTING, completed: null }).toString(), "");
  assert.equal(genreParams({ page: 2, sorting: DEFAULT_SORTING, completed: null }).toString(), "page=2");
  assert.equal(genreParams({ page: 3, sorting: "newest", completed: false }).toString(), "page=3&sorting=newest&completed=false");
  assert.equal(genreParams({ page: 1, sorting: "trending", completed: true }).toString(), "sorting=trending&completed=true");
});

test("sameParams: the same parameters in any order", () => {
  assert.equal(sameParams("sorting=new&page=2", "page=2&sorting=new"), true);
  assert.equal(sameParams(new URLSearchParams("page=2"), "?page=2"), true);
  assert.equal(sameParams("page=2", "page=2&utm_source=x"), false);
  assert.equal(sameParams("", ""), true);
});

test("the sortings are the API's, popular first", () => {
  assert.deepEqual(SORTINGS, ["popular", "rating", "most_reviewed", "newest", "new", "trending", "top_rated"]);
  assert.equal(SORTINGS[0], DEFAULT_SORTING);
});

test("emptyView: a ranking list offers the default sorting, a status every status, the genre nothing", () => {
  assert.deepEqual(RANKED_SORTINGS, ["new", "trending", "top_rated"]);
  for (const sorting of RANKED_SORTINGS) {
    for (const completed of [true, false, null]) {
      assert.deepEqual(emptyView({ sorting, completed }), { kind: "list", next: { sorting: DEFAULT_SORTING } }, `${sorting} ${completed}`);
    }
  }
  for (const sorting of SORTINGS.filter((s) => !RANKED_SORTINGS.includes(s))) {
    assert.deepEqual(emptyView({ sorting, completed: true }), { kind: "status", next: { completed: null } }, sorting);
    assert.deepEqual(emptyView({ sorting, completed: false }), { kind: "status", next: { completed: null } }, sorting);
    assert.deepEqual(emptyView({ sorting, completed: null }), { kind: "genre", next: null }, sorting);
  }
  // Every ranking list is one of the API's sortings, and the default isn't one.
  assert.ok(RANKED_SORTINGS.every((s) => SORTINGS.includes(s)));
  assert.equal(RANKED_SORTINGS.includes(DEFAULT_SORTING), false);
});
