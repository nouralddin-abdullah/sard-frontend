/* global process */
// Unit tests for src/ui/format.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";

// A fixed zone east of UTC, so an API date late in the UTC day lands on the next local day. Set before format.js
// builds its Intl formatters, hence the dynamic import.
process.env.TZ = "Asia/Riyadh";
const {
  formatCompact,
  formatDate,
  formatDateInline,
  formatDateTime,
  formatDateTimeInline,
  formatDayTime,
  formatMonth,
  formatNumber,
  formatScore,
  formatUtcDate,
} = await import("./format.js");

const NBSP = "\u00A0";

test("formatNumber groups with Western digits", () => {
  assert.equal(formatNumber(1250), "1,250");
  assert.equal(formatNumber(0), "0");
  assert.equal(formatNumber(987), "987");
  assert.equal(formatNumber(1234567), "1,234,567");
  assert.equal(formatNumber("42"), "42");
});

test("a missing number is written as nothing, never as a false «0»", () => {
  for (const value of [null, undefined, "", Number.NaN, "abc", Infinity]) {
    assert.equal(formatNumber(value), "", String(value));
    assert.equal(formatCompact(value), "", String(value));
  }
});

test("negatives take a true minus sign «−»", () => {
  assert.equal(formatNumber(-150), "\u2212150");
  assert.equal(formatNumber(-1250), "\u22121,250");
  assert.equal(formatCompact(-1200), `\u22121.2${NBSP}ألف`);
  assert.equal(formatCompact(-5), "\u22125");
  assert.equal(formatNumber(-0), "0");
});

test("formatCompact writes «ألف» from 1,000, with three significant digits as the app does", () => {
  assert.equal(formatCompact(999), "999");
  assert.equal(formatCompact(1000), `1${NBSP}ألف`);
  assert.equal(formatCompact(1200), `1.2${NBSP}ألف`);
  assert.equal(formatCompact(1234), `1.23${NBSP}ألف`);
  assert.equal(formatCompact(1045), `1.04${NBSP}ألف`); // the app's half-even rounding
  assert.equal(formatCompact(2500), `2.5${NBSP}ألف`);
  assert.equal(formatCompact(12345), `12.3${NBSP}ألف`);
  assert.equal(formatCompact(123456), `123${NBSP}ألف`);
  assert.equal(formatCompact(1250000), `1.25${NBSP}مليون`);
  assert.equal(formatCompact(0), "0");
});

test("formatCompact never writes the old «الف» and keeps the unit with its number", () => {
  for (const value of [1000, 1999, 45000, 999999]) {
    const text = formatCompact(value);
    assert.match(text, /^[\d.]+\u00A0(ألف|مليون)$/, text);
    assert.doesNotMatch(text, /الف/, text);
  }
});

test("formatScore has one decimal", () => {
  assert.equal(formatScore(4.5), "4.5");
  assert.equal(formatScore(4), "4.0");
  assert.equal(formatScore(3.96), "4.0");
  assert.equal(formatScore(0), "0.0");
  assert.equal(formatScore(null), "0.0");
});

test("formatDate writes the day, the month's name and the year", () => {
  assert.equal(formatDate(new Date(2025, 11, 25, 12)), "25 ديسمبر 2025");
  assert.equal(formatDate(new Date(2026, 0, 3, 9).getTime()), "3 يناير 2026");
  // API dates are UTC with or without "Z": 22:30 UTC is already the 25th in Riyadh.
  assert.equal(formatDate("2025-12-24T22:30:00"), "25 ديسمبر 2025");
  assert.equal(formatDate("2025-12-24T22:30:00.1234567Z"), "25 ديسمبر 2025");
  assert.equal(formatDate(null), "");
  assert.equal(formatDate(""), "");
  assert.equal(formatDate("not a date"), "");
  // .NET's empty date is "no date"; a timestamp beyond what a Date holds doesn't throw.
  assert.equal(formatDate("0001-01-01T00:00:00"), "");
  assert.equal(formatDate(1e20), "");
  assert.equal(formatDate(Number.NaN), "");
});

test("formatDateInline keeps the date on one line", () => {
  assert.equal(formatDateInline(new Date(2025, 11, 25, 12)), `25${NBSP}ديسمبر${NBSP}2025`);
  assert.equal(formatDateInline(null), "");
});

test("formatDayTime: the day and the hour to come, one unit, the year only when it isn't this one", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(formatDayTime("2026-12-20T18:00:00Z", now), `20${NBSP}ديسمبر${NBSP}في${NBSP}9:00${NBSP}م`);
  assert.equal(formatDayTime("2027-01-02T06:05:00Z", now), `2${NBSP}يناير${NBSP}2027${NBSP}في${NBSP}9:05${NBSP}ص`);
  assert.equal(formatDayTime(null, now), "");
  assert.equal(formatDayTime("not a date", now), "");
});

test("formatMonth writes the month's name and the year, in the reader's time zone", () => {
  assert.equal(formatMonth("2026-05-30T09:41:27.3317705"), "مايو 2026");
  // 22:30 UTC on 31 May is already June in Riyadh (UTC+3): the API's dates are UTC with or without the "Z".
  assert.equal(formatMonth("2026-05-31T22:30:00"), "يونيو 2026");
  assert.equal(formatMonth("2026-05-31T22:30:00Z"), "يونيو 2026");
  for (const value of [null, undefined, "", "not a date", "0001-01-01T00:00:00"]) assert.equal(formatMonth(value), "", String(value));
});

test("formatDateTime adds the time of day, in the reader's time zone", () => {
  // Riyadh is UTC+3: 12:05 UTC is 3:05 in the afternoon there.
  assert.equal(formatDateTime("2026-12-03T12:05:00"), "3 ديسمبر 2026 في 3:05 م");
  assert.equal(formatDateTime("2026-12-03T22:30:00Z"), "4 ديسمبر 2026 في 1:30 ص");
  for (const value of [null, undefined, "", "not a date", "0001-01-01T00:00:00"]) assert.equal(formatDateTime(value), "", String(value));
  assert.equal(formatDateTimeInline("2026-12-03T12:05:00"), ["3", "ديسمبر", "2026", "في", "3:05", "م"].join(NBSP));
});

test("formatUtcDate: the UTC day, whatever the reader's zone (the novel page's «آخر تحديث», as the SEO worker's)", () => {
  // 23:30 UTC is already the next day in Riyadh; the UTC date is the one the worker writes.
  assert.equal(formatUtcDate("2026-12-17T23:30:00Z"), "17 ديسمبر 2026");
  assert.equal(formatUtcDate("2026-12-17T23:30:00.000Z"), formatDate("2026-12-17T12:00:00Z"));
  assert.equal(formatUtcDate("2026-01-05T00:10:00Z"), "5 يناير 2026");
  assert.equal(formatUtcDate(null), "");
});
