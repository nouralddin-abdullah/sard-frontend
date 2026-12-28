import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  earnedOf,
  groupsOf,
  levelAsks,
  levelWords,
  lineOf,
  memberStrip,
  ownStrip,
  progressWords,
  shownLevel,
  wayTo,
  wornOf,
} from "./badge-model.js";

const strings = JSON.parse(readFileSync(new URL("../../locale/ar/badges.json", import.meta.url), "utf8"));
const t = (key, values = {}) =>
  key
    .split(".")
    .reduce((tree, name) => tree[name], strings)
    .replace(/{{(\w+)}}/g, (_, name) => values[name]);
// The strings keep a number and its word on one line; that is for the eye.
const plain = (text) => text.replaceAll("\u00A0", " ");

const level = (number, needed, unit, extra = {}) => ({
  level: number, needed, unit, did: `did ${number}`, hint: `hint ${number}`, image: `${number}.webp`, smallImage: `${number}-small.webp`, earnedAt: null, ...extra,
});
const reader = (extra = {}) => ({
  key: "reader", name: "القارئ", group: "reading", level: 2, value: 137,
  next: { level: 3, needed: 200, have: 137, unit: "فصل", hint: "اقرأ 200 فصل" },
  levels: [level(1, 10, "فصول"), level(2, 50, "فصلًا"), level(3, 200, "فصل"), level(4, 1000, "فصل")],
  ...extra,
});
const NOT_BEGUN = { level: 0, value: 0, next: { level: 1, needed: 10, have: 0, unit: "فصول", hint: "اقرأ 10 فصول" } };

test("a badge is shown at the level she has, or the first one there is to reach", () => {
  assert.equal(shownLevel(reader()).level, 2);
  assert.equal(shownLevel(reader(NOT_BEGUN)).level, 1);
  assert.deepEqual(wornOf(reader()), { key: "reader", level: 2, name: "القارئ", image: "2-small.webp" });
});

test("one she has says its level, and one of a single level what was done, never a level", () => {
  assert.equal(plain(lineOf(t, reader())), "المستوى 2 من 4");
  assert.equal(lineOf(t, reader({ level: 1, levels: [level(1, 1, null)], next: null })), "did 1");
  assert.equal(levelWords(t, 1, 1), null);
  assert.equal(levelWords(t, 0, 4), null);
});

test("one she hasn't says how far she is once she has begun, and before that how to begin", () => {
  assert.equal(plain(lineOf(t, reader({ level: 0, next: { level: 1, needed: 5, have: 3, unit: "تعليقات", hint: "اكتب 5 تعليقات" } }))), "3 من 5 تعليقات");
  assert.equal(wayTo(t, reader(NOT_BEGUN)), "اقرأ 10 فصول");
  // One that is only given: nothing is counted, and there is no next step.
  assert.equal(wayTo(t, reader({ level: 0, value: null, next: null })), "hint 1");
});

test("the numbers are grouped, and a badge without a word after its number says the numbers alone", () => {
  assert.equal(plain(progressWords(t, { have: 1250, needed: 10000, unit: "كلمة" })), "1,250 من 10,000 كلمة");
  assert.equal(plain(progressWords(t, { have: 0, needed: 1, unit: null })), "0 من 1");
});

test("a level is told by its number, «الكل» while there is nothing to have all of, or its place where nothing is counted", () => {
  const badge = reader();
  assert.deepEqual(levelAsks(t, badge, badge.levels[3]), { number: "1,000", unit: "فصل" });
  assert.deepEqual(levelAsks(t, badge, level(2, 0, "أنواع")), { number: "الكل", unit: null });
  assert.equal(plain(levelAsks(t, reader({ value: null }), level(2, 0, null)).number), "المستوى 2");
});

test("only the parts that have a badge get a chip, in the page's order", () => {
  assert.deepEqual(groupsOf([{ group: "community" }, { group: "reading" }, { group: "of-a-newer-server" }]), ["reading", "community"]);
  assert.deepEqual(groupsOf([]), []);
});

test("the strip on her profile: the first five she has, or the first there are in grey while she has none", () => {
  const badges = Array.from({ length: 7 }, (_, index) => reader({ key: `b${index}`, level: index % 7 === 0 ? 0 : 1 }));
  const strip = ownStrip({ badges, onProfile: true });
  assert.equal(earnedOf(badges).length, 6);
  assert.deepEqual([strip.pictures.map((one) => one.key), strip.count, strip.hidden], [["b1", "b2", "b3", "b4", "b5"], 6, false]);
  assert.equal(ownStrip({ badges, onProfile: false }).hidden, true);
  const none = ownStrip({ badges: badges.map((badge) => ({ ...badge, level: 0 })), onProfile: false });
  assert.deepEqual([none.pictures.length, none.count, none.hidden], [5, 0, false]);
});

test("the strip on another member's: the first five they have, nothing for nobody's", () => {
  assert.deepEqual(memberStrip({ badges: [] }), { pictures: [], count: 0, hidden: false });
  const badges = Array.from({ length: 6 }, (_, index) => ({ key: `b${index}`, image: `${index}.webp` }));
  assert.deepEqual([memberStrip({ badges }).pictures.length, memberStrip({ badges }).count], [5, 6]);
});
