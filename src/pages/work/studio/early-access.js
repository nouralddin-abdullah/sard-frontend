// Early access («الوصول المبكر», backend #94 and #96) as the work page sets it up: the server's rules
// (GET /api/novel/{id}/privilege `rules`, also while it is off), the settings it answers, and the web's own way of
// choosing what locks: the first locked chapter, by its place among the published chapters (privilegeStartSequence on
// POST …/privilege/enable; newPrivilegeStartSequence on PATCH …/privilege, forward only). The web doesn't send days, so
// turning it on there gives each chapter the server's default days. Plain functions: early-access.test.js.

import { isPublished } from "./chapter-list.js";

/** The rules the site knew before the server sent them (#96), and the fallback for any it leaves out. */
export const DEFAULT_RULES = Object.freeze({
  minCost: 100,
  maxCost: 2000,
  freeChapters: 10,
  maxLocked: 20,
  minDays: 1,
  maxDays: 30,
  defaultDays: 7,
});

const whole = (value, { up = false } = {}) => {
  const number = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(number)) return null;
  return up ? Math.ceil(number) : Math.floor(number);
};

/** `rules` from the settings: each rule the server gives, else the known one; a pair out of order is the known pair. */
export const earlyAccessRules = (json) => {
  if (!json || typeof json !== "object") return DEFAULT_RULES;
  let minCost = whole(json.minCost, { up: true }) ?? DEFAULT_RULES.minCost;
  let maxCost = whole(json.maxCost) ?? DEFAULT_RULES.maxCost;
  if (minCost < 1 || maxCost < minCost) [minCost, maxCost] = [DEFAULT_RULES.minCost, DEFAULT_RULES.maxCost];
  let minDays = whole(json.minDays, { up: true }) ?? DEFAULT_RULES.minDays;
  let maxDays = whole(json.maxDays) ?? DEFAULT_RULES.maxDays;
  if (minDays < 1 || maxDays < minDays) [minDays, maxDays] = [DEFAULT_RULES.minDays, DEFAULT_RULES.maxDays];
  const free = whole(json.freeChapters);
  const locked = whole(json.maxLockedOnEnable);
  const days = whole(json.defaultDays) ?? DEFAULT_RULES.defaultDays;
  return {
    minCost,
    maxCost,
    freeChapters: free !== null && free >= 0 ? free : DEFAULT_RULES.freeChapters,
    maxLocked: locked !== null && locked >= 1 ? locked : DEFAULT_RULES.maxLocked,
    minDays,
    maxDays,
    defaultDays: Math.min(Math.max(days, minDays), maxDays),
  };
};

const count = (value) => {
  const number = whole(value);
  return number === null ? null : Math.max(0, number);
};

/** The settings as the page reads them (`{ isEnabled: false, rules }` while it is off). */
export const settingsOf = (privilege) => {
  const enabled = privilege?.isEnabled === true;
  const days = whole(privilege?.earlyAccessDays);
  const start = whole(privilege?.privilegeStartSequence);
  return {
    enabled,
    // Whole points: the server stores a decimal; the site only ever sends whole ones.
    cost: enabled ? Math.round(Number(privilege?.subscriptionCost) || 0) : 0,
    days: days !== null && days > 0 ? days : null,
    subscribersOnly: privilege?.subscribersOnly === true,
    lockedCount: count(privilege?.lockedChaptersCount) ?? 0,
    nextUnlockAt: typeof privilege?.nextUnlockAt === "string" ? privilege.nextUnlockAt : null,
    start: start !== null && start > 0 ? start : null,
    subscribersCount: count(privilege?.subscribersCount),
    rules: earlyAccessRules(privilege?.rules),
  };
};

/** Her published chapters in her order, each with its place among them (from 1): what the lock's start counts. */
export const publishedSequence = (chapters) =>
  chapters.filter(isPublished).map((chapter, index) => ({ chapter, sequence: index + 1 }));

/** Published chapters a novel needs before early access can be turned on: the free ones and one to lock. */
export const minPublished = (rules) => rules.freeChapters + 1;

const range = (from, to) => (from > to ? [] : Array.from({ length: to - from + 1 }, (_, index) => from + index));

/**
 * Where turning it on may start the lock: never in the first free chapters, and no more than `maxLocked` chapters
 * locked (so from the last `maxLocked` published chapters on). Empty while too few chapters are published.
 */
export const enableStarts = (publishedCount, rules) => {
  if (publishedCount < minPublished(rules)) return [];
  return range(Math.max(rules.freeChapters + 1, publishedCount - rules.maxLocked + 1), publishedCount);
};

/**
 * Where the lock may move once it is on: forward only, from its first locked chapter to the last published one, never
 * into the free chapters (the server refuses a start there). The current start is always the first choice, even when a
 * reorder has brought a locked chapter into the free ones: keeping it changes nothing; moving on frees it.
 */
export const moveStarts = (currentStart, publishedCount, rules = DEFAULT_RULES) => {
  if (!currentStart || currentStart > publishedCount) return [];
  return [currentStart, ...range(Math.max(currentStart + 1, rules.freeChapters + 1), publishedCount)];
};

/** How many chapters a lock starting at `start` covers. */
export const lockCount = (start, publishedCount) => (start ? Math.max(0, publishedCount - start + 1) : 0);

/** Arabic-Indic and Persian digits as Western ones (some Arabic keyboards type «٢٥٠»): what is checked and sent. */
export const toAsciiDigits = (text) =>
  String(text ?? "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) & 0xf));

/** What is wrong with the price she typed: "required", "whole" (a fraction), "range", or null. */
export const costIssue = (text, rules) => {
  const value = toAsciiDigits(text).trim();
  if (!value) return "required";
  if (!/^\d+(?:\.\d+)?$/.test(value)) return "whole";
  const number = Number(value);
  if (!Number.isInteger(number)) return "whole";
  if (number < rules.minCost || number > rules.maxCost) return "range";
  return null;
};

/**
 * Each published chapter's state in the preview: "locked" or "free". Turning it on (`enabled` false) locks from
 * `start` to the last one. Once on, a chapter is as her list says (`isLocked`, as non-subscribers meet it); moving the
 * start forward frees the locked ones before it ("opensOnSave"), and never locks one.
 */
export const previewStates = (published, { enabled, start }) =>
  published.map(({ chapter, sequence }) => {
    if (!enabled) return sequence >= start ? "locked" : "free";
    if (chapter?.isLocked !== true) return "free";
    return start && sequence < start ? "opensOnSave" : "locked";
  });

/** What she has typed or chosen and not saved: null for a field she hasn't touched. */
export const EMPTY_DRAFT = Object.freeze({ cost: null, start: null });

/**
 * The early-access form as it stands: turning it on ("enable": the price, by default the least, and the first chapter
 * to lock, by default as many as may be locked) or changing it once on ("update": the price, and the first locked
 * chapter moved forward). `options` are the places the lock may start; `dirty` whether anything differs from what is
 * saved (or, turning on, from the defaults); `changes` what a save would send.
 */
export const draftView = (settings, published, draft = EMPTY_DRAFT) => {
  const { rules } = settings;
  const count = published.length;
  if (!settings.enabled) {
    const options = enableStarts(count, rules);
    const defaultCost = String(rules.minCost);
    const start = options.includes(draft.start) ? draft.start : (options[0] ?? null);
    const cost = draft.cost ?? defaultCost;
    return {
      mode: "enable",
      eligible: options.length > 0,
      options,
      start,
      cost,
      locked: lockCount(start, count),
      dirty:
        (draft.cost !== null && toAsciiDigits(draft.cost).trim() !== defaultCost) ||
        (draft.start !== null && draft.start !== options[0]),
      changes: { subscriptionCost: Number(toAsciiDigits(cost)), privilegeStartSequence: start },
    };
  }
  const options = moveStarts(settings.start, count, rules);
  const start = options.includes(draft.start) ? draft.start : settings.start;
  const cost = draft.cost ?? String(settings.cost);
  const costChanged = toAsciiDigits(cost).trim() !== String(settings.cost);
  const startChanged = options.length > 0 && start !== settings.start;
  const changes = {};
  if (costChanged) changes.newSubscriptionCost = Number(toAsciiDigits(cost));
  if (startChanged) changes.newPrivilegeStartSequence = start;
  return {
    mode: "update",
    eligible: true,
    options,
    start,
    cost,
    locked: lockCount(start, count),
    costChanged,
    startChanged,
    dirty: costChanged || startChanged,
    changes,
  };
};
