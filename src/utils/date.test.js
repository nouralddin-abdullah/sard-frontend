import { test } from "node:test";
import assert from "node:assert/strict";
import { agoText, getTimeAgo, toUtcIso } from "./date.js";

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const ago = (ms) => new Date(NOW - ms).toISOString();
const MIN = 60e3;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test("Arabic counts agree with their number: one, two, 3–10, 11 and up", () => {
  assert.equal(agoText(1, "minute"), "منذ دقيقة");
  assert.equal(agoText(2, "minute"), "منذ دقيقتين");
  assert.equal(agoText(3, "minute"), "منذ 3 دقائق");
  assert.equal(agoText(10, "minute"), "منذ 10 دقائق");
  assert.equal(agoText(11, "minute"), "منذ 11 دقيقة");
  assert.equal(agoText(40, "minute"), "منذ 40 دقيقة");
  assert.equal(agoText(100, "minute"), "منذ 100 دقيقة");
  assert.equal(agoText(14, "hour"), "منذ 14 ساعة");
  assert.equal(agoText(5, "hour"), "منذ 5 ساعات");
  assert.equal(agoText(11, "day"), "منذ 11 يومًا");
  assert.equal(agoText(3, "week"), "منذ 3 أسابيع");
  assert.equal(agoText(2, "month"), "منذ شهرين");
  assert.equal(agoText(10, "month"), "منذ 10 أشهر");
  assert.equal(agoText(11, "month"), "منذ 11 شهرًا");
});

test("how long ago, unit by unit", () => {
  assert.equal(getTimeAgo(ago(20e3), NOW), "الآن");
  assert.equal(getTimeAgo(ago(1 * MIN), NOW), "منذ دقيقة");
  assert.equal(getTimeAgo(ago(40 * MIN), NOW), "منذ 40 دقيقة");
  assert.equal(getTimeAgo(ago(2 * HOUR), NOW), "منذ ساعتين");
  assert.equal(getTimeAgo(ago(14 * HOUR), NOW), "منذ 14 ساعة");
  assert.equal(getTimeAgo(ago(1 * DAY), NOW), "منذ يوم");
  assert.equal(getTimeAgo(ago(4 * DAY), NOW), "منذ 4 أيام");
  assert.equal(getTimeAgo(ago(7 * DAY), NOW), "منذ أسبوع");
  assert.equal(getTimeAgo(ago(21 * DAY), NOW), "منذ 3 أسابيع");
  // Four weeks but not yet thirty days: a month, never «منذ 0 شهور».
  assert.equal(getTimeAgo(ago(28 * DAY), NOW), "منذ شهر");
  assert.equal(getTimeAgo(ago(95 * DAY), NOW), "منذ 3 أشهر");
  assert.equal(getTimeAgo(ago(335 * DAY), NOW), "منذ 11 شهرًا");
});

test("from a year back, the date in Arabic, never in English", () => {
  const old = getTimeAgo("2025-11-09T10:00:00", NOW);
  // No-break spaces: the day, the month and the year stay on one line.
  assert.equal(old, "9\u00A0نوفمبر\u00A02025");
  assert.doesNotMatch(old, /[A-Za-z]/);
});

test("the API's dates without a Z are UTC; nothing or nonsense is «غير محدد»", () => {
  assert.equal(getTimeAgo(ago(3 * HOUR).replace("Z", ""), NOW), "منذ 3 ساعات");
  assert.equal(getTimeAgo(null, NOW), "غير محدد");
  assert.equal(getTimeAgo("not a date", NOW), "غير محدد");
});

test("a day alone is that day in UTC, without the Z that not every browser reads after one", () => {
  assert.equal(toUtcIso("2026-12-27"), "2026-12-27T00:00:00.000Z");
  assert.equal(toUtcIso("2026-12-27T19:20:31"), "2026-12-27T19:20:31.000Z");
  assert.equal(toUtcIso("2026-12-27T19:20:31+02:00"), "2026-12-27T17:20:31.000Z");
});
