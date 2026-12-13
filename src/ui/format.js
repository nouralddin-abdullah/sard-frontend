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

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

/** Counts from here on are written compactly. */
export const COMPACT_FROM = 1000;

/** A whole number, grouped: «1,250». */
export const formatNumber = (value) => numbers.format(toNumber(value));

/** A count that can grow large: «999», then «1.2 ألف», «1.25 مليون». */
export const formatCompact = (value) => {
  const number = toNumber(value);
  return Math.abs(number) < COMPACT_FROM ? numbers.format(number) : compacts.format(number);
};

/** A review score with one decimal: «4.5», «4.0». */
export const formatScore = (value) => scores.format(toNumber(value));

/**
 * A day: «25 ديسمبر 2025», in the reader's time zone. Takes a Date, a timestamp or an API date string; the API's dates
 * are UTC with or without the "Z" (utils/date.js). Anything that is not a date gives "".
 */
export const formatDate = (value) => {
  let time = NaN;
  if (value instanceof Date) time = value.getTime();
  else if (typeof value === "number") time = value;
  else if (value) time = Date.parse(toUtcIso(value) ?? "");
  return Number.isFinite(time) ? dates.format(time) : "";
};
