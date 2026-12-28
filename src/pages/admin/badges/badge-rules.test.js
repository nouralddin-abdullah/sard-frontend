import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  asksForAll,
  badgeOf,
  draftOf,
  emptyDraft,
  givesMore,
  isKnownCounter,
  isUnsure,
  localTime,
  namesTyped,
  numberTyped,
  pictureProblem,
  problemsOf,
  refusalOf,
  viewHref,
  viewOf,
} from "./badge-rules.js";
import { dropDraft, keepDraft, readDraft } from "./draft-store.js";

const strings = JSON.parse(readFileSync(new URL("../../../locale/ar/admin.json", import.meta.url), "utf8")).admin.badges;

const level = (needed, extra = {}) => ({
  level: 1, needed, unit: "فصول", did: "ما أُنجز", hint: "كيف", image: "a.webp", smallImage: "a-small.webp",
  imageUrl: "https://x.test/a.webp", smallImageUrl: "https://x.test/a-small.webp", members: 0, ...extra,
});
const stored = (extra = {}) => ({
  key: "reader", name: "القارئ", description: "فصول", group: "reading", counter: "chapters-read", unit: "فصل", hidden: false,
  startsAt: null, endsAt: null, order: 10, isOn: true, members: 3, levels: [level(10), level(50)], ...extra,
});
/** What a stored badge is sent back as when nothing in its form is touched. */
const untouched = (badge) => badgeOf(draftOf(badge), badge);

test("the address gives the view, and a view its address", () => {
  const PATH = "/admin/badges";
  for (const [query, view] of [
    ["", { name: "list" }],
    ["?new=1", { name: "new" }],
    ["?edit=first-ones", { name: "edit", key: "first-ones" }],
    ["?members=reader", { name: "members", key: "reader", taken: false, level: null, page: 1 }],
    ["?members=reader&level=2&page=3", { name: "members", key: "reader", taken: false, level: 2, page: 3 }],
    ["?members=reader&taken=1", { name: "members", key: "reader", taken: true, level: null, page: 1 }],
  ]) {
    assert.deepEqual(viewOf(new URLSearchParams(query)), view, query);
    assert.equal(viewHref(PATH, view), PATH + query);
  }
  assert.deepEqual(viewOf(new URLSearchParams("?members=reader&level=99&page=-1")), { name: "members", key: "reader", taken: false, level: 10, page: 1 });
});

test("a badge goes back as it came when nothing in its form is touched", () => {
  const badge = stored({ startsAt: "2026-01-01T00:00:07Z", endsAt: "2027-01-01T00:00:00Z", hidden: true });
  const { members: _, levels, ...rest } = badge;
  assert.deepEqual(untouched(badge), {
    ...rest,
    levels: levels.map(({ needed, unit, did, hint, image, smallImage }) => ({ needed, unit, did, hint, image, smallImage })),
  });
  // «All there are» stays 0, and only as the last level of the genres'.
  const genres = stored({ counter: "genres-read", levels: [level(3), level(0)] });
  assert.deepEqual(untouched(genres).levels.map((one) => one.needed), [3, 0]);
  assert.deepEqual([asksForAll(draftOf(genres), 0), asksForAll(draftOf(genres), 1)], [false, true]);
  assert.equal(problemsOf(draftOf(genres), { isNew: false, isOn: true }), null);
});

test("a time that is changed is this computer's, sent as an instant", () => {
  const draft = { ...draftOf(stored()), ends: "2027-03-01T18:30" };
  assert.equal(badgeOf(draft, stored()).endsAt, new Date("2027-03-01T18:30").toISOString());
  assert.equal(localTime(new Date("2027-03-01T18:30").toISOString()), "2027-03-01T18:30");
  assert.equal(localTime(null), "");
});

test("an empty form is one badge that gives nobody anything, after all the others, off", () => {
  const draft = emptyDraft([stored(), stored({ order: 120 })]);
  assert.deepEqual([draft.counter, draft.order, draft.levels.length], [null, "130", 1]);
  assert.equal(emptyDraft([]).order, "10");
  const filled = { ...draft, key: "winter-winner", name: " الفائز ", description: "وصف", levels: [{ ...draft.levels[0], did: "فوز", hint: "الفوز", image: "https://x.test/1.webp", smallImage: "https://x.test/2.webp" }] };
  assert.equal(problemsOf(filled, { isNew: true }), null);
  const sent = badgeOf(filled);
  assert.deepEqual([sent.name, sent.isOn, sent.counter, sent.levels[0].needed, sent.levels[0].unit], ["الفائز", false, null, 0, null]);
});

test("what is missing in an empty form is said at each field, in words there are", () => {
  const problems = problemsOf(emptyDraft(), { isNew: true });
  assert.deepEqual(Object.keys(problems).sort(), ["description", "key", "levels", "name"]);
  assert.deepEqual(Object.keys(problems.levels[0]).sort(), ["did", "hint", "image", "smallImage"]);
  for (const { name } of [problems.key, problems.name, problems.description, ...Object.values(problems.levels[0])]) assert.ok(strings.problems[name], name);
});

test("the server's rules: keys, lengths, times, and numbers that grow", () => {
  const wrong = (extra, options = { isNew: true }) => problemsOf({ ...draftOf(stored()), ...extra }, options);
  for (const key of ["", "First", "a--b", "-a", "a b", "شارة", "a".repeat(41)]) assert.equal(wrong({ key })?.key.name, "key", key);
  for (const key of ["a", "first-ones", "top-10"]) assert.equal(wrong({ key }), null, key);
  assert.equal(wrong({ key: "Not checked" }, { isNew: false }), null);
  assert.equal(wrong({ name: "ا".repeat(61) }).name.name, "nameLong");
  assert.equal(wrong({ order: "أول" }).order.name, "order");
  assert.equal(wrong({ starts: "2027-01-02T00:00", ends: "2027-01-01T00:00" }).ends.name, "ends");
  // Who joined before no day is nobody: only while it is on does the server ask for one.
  assert.equal(wrong({ counter: "joined-before" }, { isNew: false, isOn: true }).ends.name, "endsMissing");
  assert.equal(wrong({ counter: "joined-before" }, { isNew: false, isOn: false }), null);

  const numbers = (...needed) => wrong({ levels: needed.map((one) => ({ ...draftOf(stored()).levels[0], needed: one })) })?.levels.map((one) => one?.needed ?? null);
  assert.equal(numbers("10", "50", "١٬٠٠٠"), undefined);
  assert.deepEqual(numbers("10", "10"), [null, { name: "neededOrder", before: 10 }]);
  assert.deepEqual(numbers("0", ""), [{ name: "needed" }, { name: "needed" }]);
  // A badge that is only given has no numbers to be wrong.
  assert.equal(wrong({ counter: null, levels: [{ ...draftOf(stored()).levels[0], needed: "" }] }), null);
});

test("numbers and names are read as people type them", () => {
  assert.deepEqual(["50", " ٥٠ ", "1,000", "1٬000", "", "5.5", "-3", "خمسة"].map(numberTyped), [50, 50, 1000, 1000, null, null, null, null]);
  assert.deepEqual(namesTyped(" @salma_a، hana.reads,omar-7\n@Salma_A "), ["Salma_A", "hana.reads", "omar-7"]);
  assert.deepEqual(namesTyped(" @ ، "), []);
});

test("a change that gives a badge to more members by itself is told from one that doesn't", () => {
  const was = stored({ endsAt: "2027-01-01T00:00:00Z" });
  const more = (extra) => givesMore(was, { ...untouched(was), ...extra });
  assert.equal(more({ name: "اسم آخر", order: 5 }), false);
  assert.equal(more({ levels: [level(20), level(80)] }), false);
  assert.equal(more({ levels: [level(5), level(50)] }), true);
  assert.equal(more({ levels: [level(10), level(50), level(100)] }), true);
  assert.equal(more({ counter: "comments" }), true);
  assert.equal(more({ endsAt: "2026-06-01T00:00:00Z" }), false);
  assert.equal(more({ endsAt: "2028-01-01T00:00:00Z" }), true);
  assert.equal(more({ endsAt: null }), true);
  // Nothing by itself: one that is off, and one that is only given.
  assert.equal(more({ isOn: false, levels: [level(1), level(2)] }), false);
  assert.equal(more({ counter: null }), false);
  // A number in place of «all there are» asks for less.
  const all = stored({ counter: "genres-read", levels: [level(3), level(0)] });
  assert.equal(givesMore(all, { ...untouched(all), levels: [level(3), level(9)] }), true);
});

test("the server's refusal is put at its fields, a level's over the level, the rest over the form", () => {
  const refused = (validationErrors, extra = {}) => refusalOf(Object.assign(new Error("رسالة"), { code: "ValidationFailed", details: { validationErrors } }, extra));
  assert.deepEqual(refused({ Name: ["اسم الشارة مطلوب"], EndsAt: ["وقت"], "Levels[1]": ["نص", "صورة"], Levels: ["العدد"] }), {
    fields: { name: "اسم الشارة مطلوب", ends: "وقت", levels: "العدد" },
    levels: [, "نص"], // eslint-disable-line no-sparse-arrays
    message: null,
  });
  assert.deepEqual(refused(null, { code: "BadgeExists" }), { fields: { key: "رسالة" }, levels: [], message: null });
  assert.equal(refused(null, { code: "BadgeLevelIsHeld" }).message, "رسالة");
});

test("a picture is checked before it is sent", () => {
  const webp = { type: "image/webp", size: 60_000 };
  assert.equal(pictureProblem(webp), null);
  assert.equal(pictureProblem(webp, { width: 512, height: 512 }), null);
  // One the browser can't read goes to the server, which says what is wrong with it.
  assert.equal(pictureProblem(webp, {}), null);
  assert.equal(pictureProblem({ ...webp, type: "image/jpeg" }).name, "pictureType");
  assert.equal(pictureProblem({ ...webp, size: 3 * 1024 * 1024 }).name, "pictureBig");
  assert.deepEqual(pictureProblem(webp, { width: 512, height: 500 }), { name: "pictureSquare", width: 512, height: 500 });
  assert.equal(pictureProblem(webp, { width: 16, height: 16 }).name, "pictureSide");
});

test("every counter this page knows has its words", () => {
  for (const [key, words] of Object.entries(strings.counters)) {
    assert.ok(words.name && words.about, key);
    assert.equal(isKnownCounter(key), key !== "none", key);
  }
  assert.equal(isKnownCounter("of-a-newer-server"), false);
});

test("without an answer nobody knows whether it was done; without a connection it wasn't", () => {
  assert.equal(isUnsure({ code: "Unreachable" }), true);
  assert.equal(isUnsure({ status: 503 }), true);
  assert.equal(isUnsure({ code: "Offline" }), false);
  assert.equal(isUnsure({ status: 409 }), false);
});

// ─── What was typed and not saved ───

beforeEach(() => {
  const items = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
});
afterEach(() => {
  delete globalThis.sessionStorage;
});

test("a form is found as it was left, each badge's its own, until it is saved or the badge changes", () => {
  const badge = stored();
  const draft = { ...draftOf(badge), name: "اسم آخر" };
  keepDraft("reader", badge, draft);
  keepDraft(null, null, emptyDraft());
  assert.deepEqual(readDraft("reader", badge), draft);
  assert.equal(readDraft(null, null).key, "");
  assert.equal(readDraft("pen", badge), null);
  assert.equal(readDraft("reader", { ...badge, order: 20 }), null);
  assert.deepEqual(readDraft("reader", { ...badge, members: 99 }), draft);
  dropDraft("reader");
  assert.equal(readDraft("reader", badge), null);
});

test("without storage nothing is kept, and nothing breaks", () => {
  delete globalThis.sessionStorage;
  keepDraft("reader", null, emptyDraft());
  assert.equal(readDraft("reader", null), null);
  dropDraft("reader");
});
