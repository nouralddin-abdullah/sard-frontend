import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL, EARNED, MINE, actionOf, chosenFrame, framePath, framesIn, missingPoints, partsOf, shelfOf, wayToFrame } from "./frame-model.js";

const frame = (key, shelf, rest = {}) => ({ key, name: key, shelf, price: 600, owned: false, onSale: true, badge: null, ...rest });
const given = { key: "to-the-end", name: "حتى النهاية", level: 3, levels: 3, hint: "أنهِ 20 رواية مكتملة" };
const FRAMES = [
  frame("cat", "ناعمة", { owned: true }),
  frame("moon", "كنوز", { price: 900 }),
  frame("cloud", "ناعمة"),
  frame("dragon", "حبر وورق", { price: null, badge: given }),
];

test("the parts: shelves in the order of their first frame, her own only for a member, badges' only when there are any", () => {
  assert.deepEqual(partsOf(FRAMES, { isMember: true }), [ALL, MINE, "shelf:ناعمة", "shelf:كنوز", "shelf:حبر وورق", EARNED]);
  assert.deepEqual(partsOf(FRAMES.slice(0, 1), { isMember: false }), [ALL, "shelf:ناعمة"]);
  assert.deepEqual(partsOf([], { isMember: false }), [ALL]);
});

test("a shelf called as one of the page's own parts is still a shelf", () => {
  const frames = [frame("a", "mine"), frame("b", "x", { owned: true })];
  assert.equal(shelfOf("shelf:mine"), "mine");
  assert.equal(shelfOf(MINE), null);
  assert.deepEqual(framesIn(frames, "shelf:mine").map((one) => one.key), ["a"]);
  assert.deepEqual(framesIn(frames, MINE).map((one) => one.key), ["b"]);
});

test("what a part shows", () => {
  const keys = (part) => framesIn(FRAMES, part).map((one) => one.key);
  assert.deepEqual(keys(ALL), ["cat", "moon", "cloud", "dragon"]);
  assert.deepEqual(keys("shelf:ناعمة"), ["cat", "cloud"]);
  assert.deepEqual(keys(EARNED), ["dragon"]);
});

test("the large picture has what was asked for, else what she wears, else the first", () => {
  const key = (shop, wanted) => chosenFrame(shop, wanted)?.key;
  assert.equal(key({ frames: FRAMES, worn: "cat" }, "moon"), "moon");
  assert.equal(key({ frames: FRAMES, worn: "cloud" }, "gone"), "cloud");
  assert.equal(key({ frames: FRAMES, worn: null }, null), "cat");
  assert.equal(chosenFrame({ frames: [], worn: null }, "cat"), null);
});

test("the button: by who she is, what she has and what she can pay", () => {
  const [cat, moon, , dragon] = FRAMES;
  const at = (balance, worn = null) => ({ isMember: true, balance, worn });
  assert.equal(actionOf(cat, at(0, "cat")), "takeOff");
  assert.equal(actionOf(cat, at(0)), "putOn");
  assert.equal(actionOf(moon, at(900)), "buy");
  assert.equal(actionOf(moon, at(899)), "save");
  assert.equal(actionOf(moon, at(-150)), "save");
  assert.equal(actionOf(moon, { isMember: false, balance: null, worn: null }), "signIn");
  assert.equal(actionOf(dragon, at(5000)), null);
  assert.equal(actionOf(dragon, { isMember: false, balance: null, worn: null }), null);
  assert.equal(actionOf({ ...dragon, price: 900 }, at(5000)), "buy");
});

test("the points she is short of, a balance below zero and one with decimals too", () => {
  assert.equal(missingPoints(900, 480), 420);
  assert.equal(missingPoints(900, 900), 0);
  assert.equal(missingPoints(900, 1240), 0);
  assert.equal(missingPoints(900, -150), 1050);
  assert.equal(missingPoints(900, 480.5), 420);
});

test("how far she is to the level that gives it, by her own badges", () => {
  const badges = [
    { key: "to-the-end", value: 7, now: null, levels: [{ level: 1, needed: 1 }, { level: 2, needed: 5 }, { level: 3, needed: 20, unit: "رواية" }] },
    { key: "daily", value: 40, now: 4, levels: [{ level: 1, needed: 30, unit: "يومًا" }] },
    { key: "winner", value: null, now: null, levels: [{ level: 1, needed: 0 }] },
  ];
  assert.deepEqual(wayToFrame(badges, given), { have: 7, needed: 20, unit: "رواية" });
  // Days in a row: those that still go on.
  assert.deepEqual(wayToFrame(badges, { key: "daily", level: 1 }), { have: 4, needed: 30, unit: "يومًا" });
  assert.equal(wayToFrame(badges, { key: "winner", level: 1 }), null);
  assert.equal(wayToFrame(badges, { key: "gone", level: 1 }), null);
  assert.equal(wayToFrame(undefined, given), null);
});

test("the shop's address at a frame", () => {
  assert.equal(framePath("cat"), "/frames?frame=cat");
  assert.equal(framePath(null), "/frames");
});
