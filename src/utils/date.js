/**
 * Date formatting utilities for frontend applications
 * Handles ISO datetime strings like: 2025-08-03T17:12:14.7334858
 */
// ui/format.js imports toUtcIso from here; the cycle is safe, as neither module uses the other while it loads.
import { formatDateInline as formatDay } from "../ui/format.js";

// Helper function to ensure UTC date strings are properly formatted
const ensureUTC = (dateString) => {
  if (!dateString || typeof dateString !== 'string') return dateString;
  return dateString.endsWith('Z') ? dateString : dateString + 'Z';
};

/**
 * A date from the API as an ISO string in UTC ("…Z"), or null when there is none. The API's dates are UTC; most come
 * without the "Z" (createdAt) and newer ones with it (a chapter's publishedAt), so both are read as UTC, never as the
 * browser's local time. A day alone ("2026-12-27") is that day in UTC already, and with a "Z" no date to every browser.
 */
export const toUtcIso = (value) => {
  if (!value) return null;
  const text = String(value);
  const date = new Date(/[zZ]|[+-]\d\d:\d\d$|^\d{4}-\d\d-\d\d$/.test(text) ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

// Basic formatting functions
export const formatDate = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleDateString();
};

export const formatTime = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleTimeString();
};

export const formatDateTime = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleString();
};

// Specific format functions
export const formatDateShort = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatDateLong = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export const formatTime12Hour = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

export const formatTime24Hour = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

// Relative time functions

// How Arabic counts each unit (with Western digits, as the site writes numbers): 1 «دقيقة», 2 «دقيقتين» (after «منذ»),
// 3–10 «5 دقائق», 11–99 «40 دقيقة» / «11 يومًا», 100 and up «100 دقيقة». Intl.PluralRules("ar") names these groups
// one, two, few, many and other.
const UNITS = {
  minute: { one: "دقيقة", two: "دقيقتين", few: "دقائق", many: "دقيقة", other: "دقيقة" },
  hour: { one: "ساعة", two: "ساعتين", few: "ساعات", many: "ساعة", other: "ساعة" },
  day: { one: "يوم", two: "يومين", few: "أيام", many: "يومًا", other: "يوم" },
  week: { one: "أسبوع", two: "أسبوعين", few: "أسابيع", many: "أسبوعًا", other: "أسبوع" },
  month: { one: "شهر", two: "شهرين", few: "أشهر", many: "شهرًا", other: "شهر" },
};
const pluralRules = new Intl.PluralRules("ar");

/** «منذ دقيقة», «منذ دقيقتين», «منذ 5 دقائق», «منذ 40 دقيقة»: `count` of `unit` ago, in correct Arabic agreement. */
export const agoText = (count, unit) => {
  const words = UNITS[unit];
  const group = pluralRules.select(count);
  if (group === "one") return `منذ ${words.one}`;
  if (group === "two") return `منذ ${words.two}`;
  return `منذ ${count} ${words[group] ?? words.other}`;
};

/**
 * How long ago a date was: «الآن», «منذ 5 دقائق», «منذ 14 ساعة», «منذ 3 أيام», «منذ أسبوعين», «منذ 11 شهرًا»; from a
 * year back, the day itself («9 نوفمبر 2025», ui/format.js, with no-break spaces: it often ends a sentence such as «آخر
 * قراءة …», and the day and the month must not part). The API's dates are UTC with or without the "Z". `now`
 * (a timestamp) is for tests.
 */
export const getTimeAgo = (dateString, now = Date.now()) => {
  // Handle undefined or null dates
  if (!dateString) return "غير محدد";
  
  // Backend stores dates as UTC without 'Z' suffix, so we need to append it
  const utcDateString = toUtcIso(dateString);
  const date = new Date(utcDateString ?? NaN);
  
  // Check if date is invalid
  if (isNaN(date.getTime())) return "غير محدد";
  
  const diffMs = now - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffSecs < 60) return "الآن";
  if (diffMins < 60) return agoText(diffMins, "minute");
  if (diffHours < 24) return agoText(diffHours, "hour");
  if (diffDays < 7) return agoText(diffDays, "day");
  if (diffWeeks < 4) return agoText(diffWeeks, "week");
  if (diffMonths < 12) return agoText(Math.max(1, diffMonths), "month");

  // A year or more: the date, in Arabic («9 نوفمبر 2025»), not "Nov 9, 2025".
  return formatDay(utcDateString);
};

export const isToday = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  const today = new Date();
  return date.toDateString() === today.toDateString();
};

export const isYesterday = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return date.toDateString() === yesterday.toDateString();
};

// Custom format functions
export const formatCustom = (dateString, options = {}) => {
  const date = new Date(ensureUTC(dateString));
  return date.toLocaleDateString("en-US", options);
};

export const formatDateOnly = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toISOString().split("T")[0]; // Returns YYYY-MM-DD
};

export const formatForInput = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return date.toISOString().slice(0, 16); // Returns YYYY-MM-DDTHH:mm for datetime-local input
};

// Smart formatting based on context - Arabic
export const formatSmart = (dateString) => {
  if (!dateString) return "غير متوفر";
  
  const date = new Date(ensureUTC(dateString));
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  // Get time in 12-hour format
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const hour12 = hours % 12 || 12;
  const minuteStr = minutes.toString().padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص'; // م for PM (مساءً), ص for AM (صباحاً)
  const timeStr = `${hour12}:${minuteStr} ${period}`;
  
  if (isToday(dateString)) {
    return `اليوم ${timeStr}`;
  }
  if (isYesterday(dateString)) {
    return `أمس ${timeStr}`;
  }

  if (diffDays < 7) {
    const weekdays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return `${weekdays[date.getDay()]} ${timeStr}`;
  }

  // For older dates, show date
  const day = date.getDate();
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  
  return `${day} ${month} ${year}`;
};

// Utility functions
export const isValidDate = (dateString) => {
  const date = new Date(ensureUTC(dateString));
  return !isNaN(date.getTime());
};

export const safeFormat = (dateString, formatter = formatDateTime) => {
  if (!dateString) return "N/A";
  if (!isValidDate(dateString)) return "Invalid Date";
  return formatter(dateString);
};

// Get time since date in Arabic (for joined date)
export const getTimeSinceArabic = (dateString) => {
  if (!dateString) return "غير محدد";
  
  const utcDateString = dateString.endsWith('Z') ? dateString : dateString + 'Z';
  const date = new Date(utcDateString);
  
  if (isNaN(date.getTime())) return "غير محدد";
  
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);
  
  if (diffYears >= 1) {
    return `منذ ${diffYears} ${diffYears === 1 ? 'سنة' : diffYears === 2 ? 'سنتين' : 'سنوات'}`;
  }
  if (diffMonths >= 1) {
    return `منذ ${diffMonths} ${diffMonths === 1 ? 'شهر' : diffMonths === 2 ? 'شهرين' : 'شهور'}`;
  }
  if (diffDays >= 1) {
    return `منذ ${diffDays} ${diffDays === 1 ? 'يوم' : diffDays === 2 ? 'يومين' : 'أيام'}`;
  }
  
  return "منذ اليوم";
};

// Example usage:
/*
const exampleDate = '2025-08-03T17:12:14.7334858';

console.log(formatDate(exampleDate));         // 8/3/2025
console.log(formatTime(exampleDate));         // 5:12:14 PM
console.log(formatDateTime(exampleDate));     // 8/3/2025, 5:12:14 PM
console.log(formatDateShort(exampleDate));    // Aug 3, 2025
console.log(formatDateLong(exampleDate));     // Sunday, August 3, 2025
console.log(formatTime12Hour(exampleDate));   // 5:12 PM
console.log(formatTime24Hour(exampleDate));   // 17:12
console.log(getTimeAgo(exampleDate));         // Will show relative time
console.log(formatSmart(exampleDate));        // Context-aware formatting
console.log(getTimeSinceArabic(exampleDate)); // منذ X سنوات/شهور/أيام
*/
