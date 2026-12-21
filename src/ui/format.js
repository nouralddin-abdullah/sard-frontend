import { toUtcIso } from "../utils/date.js";

// The site's one way to write numbers and dates (docs/design/web-design-system.md §5.1), the same as the app's
// lib/ui/core/formatting.dart: Western digits, as the app uses them, in Arabic wording. Pages replace their scattered
// toLocaleString calls with these as they are rewritten.

const LOCALE = "ar";
const DIGITS = "latn";

const numbers = new Intl.NumberFormat(LOCALE, { numberingSystem: DIGITS });
// Three significant digits, as the app's NumberFormat.compact: «1.2 ألف», «1.23 ألف», «12.3 ألف», «123 ألف». Half-even,
// as the app rounds (1045 is «1.04 ألف»). The unit is written «ألف», never the old site's «الف», and Intl joins it to
// the number with a no-break space, so the two never split across lines.
const compacts = new Intl.NumberFormat(LOCALE, {
  numberingSystem: DIGITS,
  notation: "compact",
  maximumSignificantDigits: 3,
  roundingMode: "halfEven",
});
const scores = new Intl.NumberFormat(LOCALE, {
  numberingSystem: DIGITS,
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dates = new Intl.DateTimeFormat(LOCALE, {
  numberingSystem: DIGITS,
  day: "numeric",
  month: "long",
  year: "numeric",
});
// The same day on the UTC calendar, wherever it is read: the novel page's «آخر تحديث», which the SEO worker writes too
// (it runs in UTC), so a crawler and a reader see the same day.
const utcDates = new Intl.DateTimeFormat(LOCALE, {
  numberingSystem: DIGITS,
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dayTimeParts = { numberingSystem: DIGITS, day: "numeric", month: "long", hour: "numeric", minute: "2-digit" };
const dayTimes = new Intl.DateTimeFormat(LOCALE, dayTimeParts);
const dayTimesWithYear = new Intl.DateTimeFormat(LOCALE, { ...dayTimeParts, year: "numeric" });
const months = new Intl.DateTimeFormat(LOCALE, { numberingSystem: DIGITS, month: "long", year: "numeric" });
const dateTimes = new Intl.DateTimeFormat(LOCALE, {
  numberingSystem: DIGITS,
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

/** A number to write, or null when there is none (null, undefined, "", not a number): written as nothing, not «0». */
const present = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number + 0 : null; // + 0 turns -0 into 0 (Intl would write «-0»)
};

// Below zero, a true minus sign «−» (U+2212), as the app writes a balance: «−150».
const MINUS = "\u2212";
const signed = (number, write) => (number < 0 ? `${MINUS}${write(-number)}` : write(number));

/** Counts from here on are written compactly. */
export const COMPACT_FROM = 1000;

/** A whole number, grouped: «1,250», «−150». Nothing for a missing value. */
export const formatNumber = (value) => {
  const number = present(value);
  return number === null ? "" : signed(number, (n) => numbers.format(n));
};

/** A count that can grow large: «999», then «1.2 ألف», «1.25 مليون». Nothing for a missing value. */
export const formatCompact = (value) => {
  const number = present(value);
  if (number === null) return "";
  return signed(number, (n) => (n < COMPACT_FROM ? numbers.format(n) : compacts.format(n)));
};

/** A review score with one decimal: «4.5», «4.0». */
export const formatScore = (value) => scores.format(toNumber(value));

/** A date (a Date, a timestamp or an API date string) through `formatter`, or "" when it isn't one. */
const format = (formatter, value) => {
  let time = NaN;
  if (value instanceof Date) time = value.getTime();
  else if (typeof value === "number") time = value;
  // .NET's default date ("0001-01-01T00:00:00") is how the API says "no date".
  else if (value && !String(value).startsWith("0001-01-01")) time = Date.parse(toUtcIso(value) ?? "");
  if (!Number.isFinite(time)) return "";
  try {
    return formatter.format(time);
  } catch {
    return ""; // beyond the range a Date can hold
  }
};

/**
 * A day: «25 ديسمبر 2025», in the reader's time zone. Takes a Date, a timestamp or an API date string; the API's dates
 * are UTC with or without the "Z" (utils/date.js). Anything that is not a date gives "".
 */
export const formatDate = (value) => format(dates, value);

/**
 * A day on the UTC calendar: «17 ديسمبر 2026», as formatDate writes it but the same wherever it is read (a chapter out
 * at 23:30 UTC is that day everywhere): the SEO worker's novel page («آخر تحديث»), which has no reader's time zone.
 * Read like formatDate; "" for no date.
 */
export const formatUtcDate = (value) => format(utcDates, value);

/** A month: «مايو 2026» (the app's yMMMM), as the profile's «في سرد منذ …». Read like formatDate; "" for no date. */
export const formatMonth = (value) => format(months, value);

/**
 * A day and its time: «3 ديسمبر 2026 في 3:05 م», for a record support matches to a member's report (a wallet request,
 * a movement of her points). Read like formatDate; "" for no date.
 */
export const formatDateTime = (value) => format(dateTimes, value);

/** formatDate for inside a sentence: no-break spaces, so the day, month and year stay on one line (the app's). */
export const formatDateInline = (value) => formatDate(value).replace(/ /g, "\u00A0");

/**
 * A moment to come, with its hour, as one unbreakable unit: «20 ديسمبر في 9:00 م» (the year only when it isn't this
 * year's), in the reader's time zone: when a scheduled chapter publishes itself, when a locked one opens. Takes what
 * formatDate takes; `now` (a timestamp) is for tests. Anything that is not a date gives "".
 */
export const formatDayTime = (value, now = Date.now()) => {
  let time = NaN;
  if (value instanceof Date) time = value.getTime();
  else if (typeof value === "number") time = value;
  else if (value && !String(value).startsWith("0001-01-01")) time = Date.parse(toUtcIso(value) ?? "");
  if (!Number.isFinite(time)) return "";
  try {
    const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
    return (sameYear ? dayTimes : dayTimesWithYear).format(time).replace(/ /g, "\u00A0");
  } catch {
    return "";
  }
};
/** formatDateTime kept on one line (no-break spaces), for a row of facts that wraps between them, never inside. */
export const formatDateTimeInline = (value) => formatDateTime(value).replace(/ /g, "\u00A0");
