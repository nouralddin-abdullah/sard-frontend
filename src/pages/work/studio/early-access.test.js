// Unit tests for src/pages/work/studio/early-access.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_RULES,
  costIssue,
  earlyAccessRules,
  toAsciiDigits,
  enableStarts,
  lockCount,
  minPublished,
  moveStarts,
  previewStates,
  publishedSequence,
  settingsOf,
} from "./early-access.js";

test("earlyAccessRules: the server's rules, the known ones for what it leaves out or sends out of sense", () => {
  assert.equal(earlyAccessRules(undefined), DEFAULT_RULES);
  assert.deepEqual(
    earlyAccessRules({ minCost: 100, maxCost: 2000, freeChapters: 10, maxLockedOnEnable: 20, minDays: 1, maxDays: 30, defaultDays: 7 }),
    DEFAULT_RULES
  );
  assert.deepEqual(earlyAccessRules({ minCost: 150, maxCost: 900 }), { ...DEFAULT_RULES, minCost: 150, maxCost: 900 });
  assert.deepEqual(earlyAccessRules({ minCost: 900, maxCost: 100 }), DEFAULT_RULES);
  assert.equal(earlyAccessRules({ minCost: 99.2 }).minCost, 100);
  assert.equal(earlyAccessRules({ freeChapters: 5, maxLockedOnEnable: 0 }).freeChapters, 5);
  assert.equal(earlyAccessRules({ maxLockedOnEnable: 0 }).maxLocked, 20);
  assert.equal(earlyAccessRules({ defaultDays: 90 }).defaultDays, 30);
});

test("settingsOf: on and off as the API answers them", () => {
  assert.deepEqual(settingsOf({ isEnabled: false, rules: { minCost: 100 } }), {
    enabled: false,
    cost: 0,
    days: null,
    subscribersOnly: false,
    lockedCount: 0,
    nextUnlockAt: null,
    start: null,
    subscribersCount: null,
    rules: DEFAULT_RULES,
  });
  const on = settingsOf({
    isEnabled: true,
    subscriptionCost: 200.0,
    earlyAccessDays: 7,
    subscribersOnly: false,
    lockedChaptersCount: 3,
    nextUnlockAt: "2026-12-20T09:40:00Z",
    privilegeStartSequence: 13,
    totalPublishedChapters: 15,
    subscribersCount: 4,
  });
  assert.equal(on.enabled, true);
  assert.equal(on.cost, 200);
  assert.equal(on.days, 7);
  assert.equal(on.lockedCount, 3);
  assert.equal(on.start, 13);
  assert.equal(on.subscribersCount, 4);
  assert.equal(settingsOf({ isEnabled: true, subscribersOnly: true, earlyAccessDays: null }).days, null);
  assert.equal(settingsOf(null).enabled, false);
});

test("publishedSequence: published chapters only, numbered among themselves in her order", () => {
  const list = [
    { id: "a", status: "Published" },
    { id: "d", status: "Draft" },
    { id: "b", status: "Published" },
  ];
  assert.deepEqual(
    publishedSequence(list).map(({ chapter, sequence }) => [chapter.id, sequence]),
    [
      ["a", 1],
      ["b", 2],
    ]
  );
});

test("enableStarts: never the first ten, at most twenty locked, none while fewer than eleven are published", () => {
  assert.equal(minPublished(DEFAULT_RULES), 11);
  assert.deepEqual(enableStarts(10, DEFAULT_RULES), []);
  assert.deepEqual(enableStarts(11, DEFAULT_RULES), [11]);
  assert.deepEqual(enableStarts(15, DEFAULT_RULES), [11, 12, 13, 14, 15]);
  const fifty = enableStarts(50, DEFAULT_RULES);
  assert.equal(fifty[0], 31);
  assert.equal(fifty.at(-1), 50);
  assert.equal(lockCount(fifty[0], 50), 20);
  assert.equal(lockCount(null, 50), 0);
});

test("moveStarts: forward only, from the first locked chapter to the last published, never into the free ones", () => {
  assert.deepEqual(moveStarts(13, 15), [13, 14, 15]);
  // A reorder brought a locked chapter to place 2: keeping it, or moving past the free ones.
  assert.deepEqual(moveStarts(2, 13), [2, 11, 12, 13]);
  // Nothing locked: the API says the place after the last chapter, and there is nowhere to move.
  assert.deepEqual(moveStarts(16, 15), []);
  assert.deepEqual(moveStarts(null, 15), []);
});

test("costIssue: whole points within the rules", () => {
  assert.equal(costIssue("", DEFAULT_RULES), "required");
  assert.equal(costIssue("  ", DEFAULT_RULES), "required");
  assert.equal(costIssue("150.5", DEFAULT_RULES), "whole");
  assert.equal(costIssue("abc", DEFAULT_RULES), "whole");
  assert.equal(costIssue("-5", DEFAULT_RULES), "whole");
  assert.equal(costIssue("99", DEFAULT_RULES), "range");
  assert.equal(costIssue("2001", DEFAULT_RULES), "range");
  assert.equal(costIssue("100", DEFAULT_RULES), null);
  assert.equal(costIssue("2000", DEFAULT_RULES), null);
  assert.equal(costIssue("150.0", DEFAULT_RULES), null);
  // Arabic-Indic and Persian digits are numbers too.
  assert.equal(costIssue("٢٥٠", DEFAULT_RULES), null);
  assert.equal(costIssue("۲۵۰", DEFAULT_RULES), null);
  assert.equal(costIssue("٩٩", DEFAULT_RULES), "range");
  assert.equal(toAsciiDigits("٢٥٠ و۱"), "250 و1");
});

test("previewStates: turning on locks from the start; once on, moving forward frees and never locks", () => {
  const published = [1, 2, 3, 4].map((sequence) => ({ chapter: { id: `c${sequence}` }, sequence }));
  assert.deepEqual(previewStates(published, { enabled: false, start: 3 }), ["free", "free", "locked", "locked"]);
  const on = published.map(({ chapter, sequence }) => ({
    chapter: { ...chapter, isLocked: sequence >= 2 && sequence !== 3 },
    sequence,
  }));
  assert.deepEqual(previewStates(on, { enabled: true, start: 2 }), ["free", "locked", "free", "locked"]);
  assert.deepEqual(previewStates(on, { enabled: true, start: 4 }), ["free", "opensOnSave", "free", "locked"]);
});

test("draftView: turning on starts from the defaults; once on, only what she changed is sent", async () => {
  const { draftView, EMPTY_DRAFT } = await import("./early-access.js");
  const published = Array.from({ length: 15 }, (_, index) => ({ chapter: { id: `c${index + 1}` }, sequence: index + 1 }));
  const off = settingsOf({ isEnabled: false });
  const fresh = draftView(off, published, EMPTY_DRAFT);
  assert.equal(fresh.mode, "enable");
  assert.equal(fresh.eligible, true);
  assert.deepEqual(fresh.options, [11, 12, 13, 14, 15]);
  assert.equal(fresh.start, 11);
  assert.equal(fresh.cost, "100");
  assert.equal(fresh.locked, 5);
  assert.equal(fresh.dirty, false);
  assert.deepEqual(fresh.changes, { subscriptionCost: 100, privilegeStartSequence: 11 });
  const chosen = draftView(off, published, { cost: "250", start: 14 });
  assert.equal(chosen.dirty, true);
  assert.equal(chosen.locked, 2);
  assert.deepEqual(chosen.changes, { subscriptionCost: 250, privilegeStartSequence: 14 });
  // A start that isn't offered falls back to the default.
  assert.equal(draftView(off, published, { cost: null, start: 3 }).start, 11);
  assert.equal(draftView(off, published.slice(0, 10), EMPTY_DRAFT).eligible, false);

  const on = settingsOf({ isEnabled: true, subscriptionCost: 200, privilegeStartSequence: 13, earlyAccessDays: 7 });
  const saved = draftView(on, published, EMPTY_DRAFT);
  assert.equal(saved.mode, "update");
  assert.deepEqual(saved.options, [13, 14, 15]);
  assert.equal(saved.dirty, false);
  assert.deepEqual(saved.changes, {});
  assert.deepEqual(draftView(on, published, { cost: "300", start: null }).changes, { newSubscriptionCost: 300 });
  assert.deepEqual(draftView(on, published, { cost: null, start: 15 }).changes, { newPrivilegeStartSequence: 15 });
  assert.deepEqual(draftView(on, published, { cost: "٣٠٠", start: null }).changes, { newSubscriptionCost: 300 });
  assert.deepEqual(draftView(off, published, { cost: "٢٥٠", start: null }).changes, { subscriptionCost: 250, privilegeStartSequence: 11 });
  assert.equal(draftView(on, published, { cost: " 200 ", start: 13 }).dirty, false);
});
