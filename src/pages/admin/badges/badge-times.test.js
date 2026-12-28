/* global process */
import { test } from "node:test";
import assert from "node:assert/strict";
import { halfTyped, instantOf, momentOf, partsOf, partsProblem, stillHalf } from "./badge-times.js";

const HOUR = 3600e3;
/** Runs in a place's time, and puts the computer's own back. */
const inZone = (zone, run) => {
  const own = process.env.TZ;
  process.env.TZ = zone;
  try {
    run();
  } finally {
    if (own === undefined) delete process.env.TZ;
    else process.env.TZ = own;
  }
};

test("a day alone starts with its first moment, and ends with its last", () => {
  inZone("Africa/Cairo", () => {
    assert.equal(instantOf({ day: "2027-01-02", time: "" }, false), "2027-01-01T22:00:00.000Z");
    assert.equal(instantOf({ day: "2027-01-31", time: "" }, true), "2027-01-31T22:00:00.000Z");
    assert.equal(instantOf({ day: "2027-01-31", time: "18:30" }, true), "2027-01-31T16:30:00.000Z");
    assert.equal(instantOf({ day: "", time: "" }, true), null);
    // The last day of a year, and of a February.
    assert.equal(instantOf({ day: "2026-12-31", time: "" }, true), "2026-12-31T22:00:00.000Z");
    assert.equal(instantOf({ day: "2028-02-29", time: "" }, true), "2028-02-29T22:00:00.000Z");
  });
});

test("what is stored is read back as it was typed, in any place", () => {
  for (const zone of ["UTC", "Africa/Cairo", "America/New_York", "Asia/Kolkata"]) {
    inZone(zone, () => {
      for (const isEnd of [false, true]) {
        // The clocks go forward in Cairo at the midnight before 2027-04-30, which has no 00:00.
        for (const day of ["2027-01-31", "2027-03-14", "2027-04-29", "2027-04-30", "2027-10-28", "2027-12-31"]) {
          for (const time of ["", "18:30"]) assert.deepEqual(partsOf(instantOf({ day, time }, isEnd), isEnd), { day, time }, `${zone} ${day} ${time} ${isEnd}`);
        }
      }
    });
  }
  assert.deepEqual(partsOf(null, true), { day: "", time: "" });
  assert.deepEqual(partsOf("no date", false), { day: "", time: "" });
});

test("an instant nobody touched stays to the second", () => {
  const was = "2027-01-01T10:20:37Z";
  for (const isEnd of [false, true]) {
    assert.equal(instantOf(partsOf(was, isEnd), isEnd, was), was);
    assert.notEqual(instantOf({ ...partsOf(was, isEnd), time: "" }, isEnd, was), was);
  }
});

test("a date or an hour that isn't whole is never taken for an empty one", () => {
  const none = { day: "", time: "" };
  assert.equal(partsProblem(none), null);
  assert.equal(partsProblem({ day: "2027-01-31", time: "" }), null);
  assert.equal(partsProblem({ day: "2027-01-31", time: "18:30" }), null);
  assert.equal(partsProblem(none, { day: true }), "day");
  assert.equal(partsProblem({ day: "2027-01-31", time: "" }, { time: true }), "time");
  assert.equal(partsProblem(none, { time: true }), "time");
  assert.equal(partsProblem({ day: "", time: "18:30" }), "dayMissing");
  // From a browser that gives a plain text field for it.
  for (const day of ["31/1/2027", "2027-1-31", "2027-02-30", "2027-13-01"]) assert.equal(partsProblem({ day, time: "" }), "day", day);
  assert.equal(partsProblem({ day: "2027-01-31", time: "6 م" }), "time");
  // A year still being typed.
  assert.equal(partsProblem({ day: "0027-01-31", time: "" }), "year");
});

test("half typed fields are told by the browser's own word for them", () => {
  const field = (part, badInput) => ({ dataset: { part }, validity: { badInput } });
  const form = { querySelectorAll: () => [field("starts.day", false), field("ends.day", true), field("ends.time", true)] };
  assert.deepEqual(halfTyped(form), { ends: { day: true, time: true } });
  assert.deepEqual(halfTyped(null), {});
  // Mended one after the other; one she has begun since waits for the next save.
  const both = { ends: { day: true, time: true } };
  assert.deepEqual(stillHalf(both, { ends: { time: true }, starts: { day: true } }), { ends: { time: true } });
  assert.deepEqual(stillHalf(both, {}), {});
  assert.deepEqual(stillHalf({}, both), {});
});

test("in a sentence, a whole day is that day, an end's the last one, and anything else has its hour", () => {
  inZone("Africa/Cairo", () => {
    const midnight = "2027-01-31T22:00:00Z";
    assert.deepEqual(momentOf(midnight, true), { date: new Date(2027, 0, 31), hasTime: false });
    assert.deepEqual(momentOf(midnight, false), { date: new Date(2027, 1, 1), hasTime: false });
    const later = new Date(Date.parse(midnight) + HOUR).toISOString();
    assert.deepEqual(momentOf(later, true), { date: new Date(later), hasTime: true });
  });
  assert.equal(momentOf(null, true), null);
});
