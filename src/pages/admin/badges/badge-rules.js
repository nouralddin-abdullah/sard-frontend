import { instantOf, partsOf, partsProblem } from "./badge-times.js";

// What the admins' badges page works out without React: which view an address asks for, a badge as its form's fields, what
// is wrong with them, and what is sent. A badge as the API gives it (GET /api/admin/badges): { key, name, description,
// group, counter (null: only given by hand), unit, hidden, startsAt, endsAt, order, isOn, members, levels: [{ level,
// needed (0: all there are), unit, did, hint, image, smallImage, imageUrl, smallImageUrl, giftFrame, members }] }.
// `giftFrame` is the key of the avatar frame a level gives, or null; a server without frames has no such field, and then none
// is sent.

export const GROUPS = ["reading", "writing", "community"];

/** The counter of «all there are», which only the last level may ask for, and the one that needs its end. */
const GENRES = "genres-read";
const JOINED_BEFORE = "joined-before";

// The counters this page has words for (admin.badges.counters.*); one of a newer server is shown by its name.
const KNOWN_COUNTERS = [
  "chapters-read", "novels-finished", "days-in-a-row", GENRES, "reviews-liked", "comments", "chapters-published",
  "words-published", "followers", "points-given", "days-with-sard", JOINED_BEFORE, "competitions-won",
];
export const isKnownCounter = (counter) => KNOWN_COUNTERS.includes(counter);
export const canAskForAll = (counter) => counter === GENRES;
export const needsEnd = (counter) => counter === JOINED_BEFORE;

// The server's limits.
export const MAX_LEVELS = 10;
export const LIMITS = { key: 40, name: 60, description: 300, unit: 30, did: 100, hint: 100, note: 200, names: 200 };
const PICTURE_TYPES = ["image/webp", "image/png"];
export const PICTURE_ACCEPT = PICTURE_TYPES.join(",");
const PICTURE_BYTES = 2 * 1024 * 1024;
const PICTURE_SIDES = [24, 2048];

// ─── The address ───

/**
 * The view an address asks for: the list, ?new=1, ?edit={key}, or ?members={key} with ?level=, ?taken=1 and ?page=.
 */
export const viewOf = (params) => {
  const whole = (name, max) => {
    const number = Math.trunc(Number(params.get(name)));
    return number >= 1 ? Math.min(number, max) : null;
  };
  if (params.get("members")) {
    const taken = params.get("taken") === "1";
    return { name: "members", key: params.get("members"), taken, level: taken ? null : whole("level", MAX_LEVELS), page: whole("page", 100_000) ?? 1 };
  }
  if (params.get("edit")) return { name: "edit", key: params.get("edit") };
  return { name: params.has("new") ? "new" : "list" };
};

/** The address of a view, without what goes without saying. */
export const viewHref = (pathname, view = {}) => {
  const params = new URLSearchParams();
  if (view.name === "new") params.set("new", "1");
  if (view.name === "edit") params.set("edit", view.key);
  if (view.name === "members") {
    params.set("members", view.key);
    if (view.taken) params.set("taken", "1");
    else if (view.level) params.set("level", String(view.level));
    if (view.page > 1) params.set("page", String(view.page));
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
};

// ─── The form ───

/** A whole number typed with Western or Arabic digits, with or without the commas of thousands; null for anything else. */
export const numberTyped = (text) => {
  const digits = String(text ?? "")
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[,٬]/g, "");
  return /^\d{1,15}$/.test(digits) ? Number(digits) : null;
};

/** The frame a level gives, where the server knows of frames: a field that isn't sent changes nothing. */
const giftOf = ({ giftFrame }) => (giftFrame === undefined ? {} : { giftFrame });

export const emptyLevel = () => ({ needed: "", all: false, unit: "", did: "", hint: "", image: "", smallImage: "", imageUrl: "", smallImageUrl: "", giftFrame: null });

/**
 * A new badge's form: one that is only given by hand, with one level, after all the others on the page. It gives nobody
 * anything until somebody is named, whatever is forgotten in it.
 */
export const emptyDraft = (badges = []) => ({
  key: "",
  name: "",
  description: "",
  group: "community",
  counter: null,
  order: String(Math.max(0, ...badges.map((badge) => badge.order)) + 10),
  hidden: false,
  starts: partsOf(null),
  ends: partsOf(null),
  levels: [emptyLevel()],
});

/** A badge as its form's fields. */
export const draftOf = (badge) => ({
  key: badge.key,
  name: badge.name,
  description: badge.description,
  group: badge.group,
  counter: badge.counter,
  order: String(badge.order),
  hidden: badge.hidden,
  starts: partsOf(badge.startsAt, false),
  ends: partsOf(badge.endsAt, true),
  levels: badge.levels.map((level) => ({
    needed: level.needed > 0 ? String(level.needed) : "",
    all: canAskForAll(badge.counter) && level.needed === 0,
    unit: level.unit ?? "",
    did: level.did,
    hint: level.hint,
    image: level.image,
    smallImage: level.smallImage,
    imageUrl: level.imageUrl,
    smallImageUrl: level.smallImageUrl,
    ...giftOf(level),
  })),
});

/** Whether this level of the draft asks for all there are: only the last one of the genres' can. */
export const asksForAll = (draft, index) => draft.levels[index].all && canAskForAll(draft.counter) && index === draft.levels.length - 1;

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isEmpty = (text) => !text.trim();

/**
 * What is wrong with a draft, by field, as names of strings (admin.badges.problems.*) with what goes into them: the
 * server's own rules, so that nothing is sent that it would refuse. Null when nothing is. `isOn`: the badge is on;
 * `half`: the parts of its days that are only half typed (badge-times.js, halfTyped).
 */
export const problemsOf = (draft, { isNew, isOn = false, half = {} }) => {
  const problems = {};
  const say = (field, name, values) => (problems[field] ??= { name, ...values });
  if (isNew && !(draft.key.length <= LIMITS.key && KEY.test(draft.key))) say("key", "key");
  if (isEmpty(draft.name)) say("name", "name");
  if (draft.name.trim().length > LIMITS.name) say("name", "nameLong");
  if (isEmpty(draft.description)) say("description", "description");
  if (draft.description.trim().length > LIMITS.description) say("description", "descriptionLong");
  if (numberTyped(draft.order) === null) say("order", "order");
  for (const field of ["starts", "ends"]) {
    const wrong = partsProblem(draft[field], half[field]);
    if (wrong) say(field, wrong);
  }
  if (!problems.starts && !problems.ends) {
    const [starts, ends] = [instantOf(draft.starts, false), instantOf(draft.ends, true)];
    if (starts && ends && ends <= starts) say("ends", "ends");
    if (isOn && needsEnd(draft.counter) && !ends) say("ends", "endsMissing");
  }

  let before = 0;
  const levels = draft.levels.map((level, index) => {
    const wrong = {};
    const sayHere = (field, name, values) => (wrong[field] ??= { name, ...values });
    if (draft.counter !== null && !asksForAll(draft, index)) {
      const needed = numberTyped(level.needed);
      if (!needed) sayHere("needed", "needed");
      else if (needed <= before) sayHere("needed", "neededOrder", { before });
      before = Math.max(before, needed ?? 0);
    }
    if (level.unit.trim().length > LIMITS.unit) sayHere("unit", "unitLong");
    if (isEmpty(level.did)) sayHere("did", "did");
    if (level.did.trim().length > LIMITS.did) sayHere("did", "didLong");
    if (isEmpty(level.hint)) sayHere("hint", "hint");
    if (level.hint.trim().length > LIMITS.hint) sayHere("hint", "hintLong");
    if (!level.image) sayHere("image", "image");
    if (!level.smallImage) sayHere("smallImage", "smallImage");
    return Object.keys(wrong).length ? wrong : null;
  });
  if (levels.some(Boolean)) problems.levels = levels;
  return Object.keys(problems).length ? problems : null;
};

/** The badge to send, whole, from its form; `was` is it as it is stored, for what the form doesn't show. */
export const badgeOf = (draft, was = null) => ({
  key: draft.key,
  name: draft.name.trim(),
  description: draft.description.trim(),
  group: draft.group,
  counter: draft.counter,
  unit: was?.unit ?? null,
  hidden: draft.hidden,
  startsAt: instantOf(draft.starts, false, was?.startsAt),
  endsAt: instantOf(draft.ends, true, was?.endsAt),
  order: numberTyped(draft.order),
  isOn: was?.isOn ?? false,
  levels: draft.levels.map((level, index) => ({
    needed: draft.counter === null || asksForAll(draft, index) ? 0 : numberTyped(level.needed),
    unit: level.unit.trim() || null,
    did: level.did.trim(),
    hint: level.hint.trim(),
    image: level.image,
    smallImage: level.smallImage,
    ...giftOf(level),
  })),
});

// ─── What a change does by itself ───

const startOf = (badge) => (badge.startsAt ? Date.parse(badge.startsAt) : -Infinity);

/** Until when what is done counts; of the badge of who joined before a day, nothing without that day. */
const untilOf = (badge) => (badge.endsAt ? Date.parse(badge.endsAt) : needsEnd(badge.counter) ? -Infinity : Infinity);

/** Whether somebody who has nothing by `was` (null: it wasn't counted) may get something by `badge`. */
const asksForLess = (was, badge) =>
  untilOf(badge) > -Infinity &&
  badge.levels.some((level, index) => {
    const before = was?.levels[index];
    if (!before) return true;
    // How many «all there are» is, only the server knows: a number in its place, or it in a number's, may be less.
    if (!level.needed !== !before.needed) return true;
    return level.needed < before.needed || untilOf(badge) > untilOf(was);
  });

/**
 * Whether saving `badge` in place of `was` gives it to more members by itself, which nothing takes back: "now", by the
 * server's next look; "start", once it begins, for more of them or sooner than it was to be; or null. The server's own
 * rule (Infrastructure/Badges/BadgeRules.cs: a badge is counted while it is on, its start has come and its counter is
 * kept; everybody is counted when one that is counted gives more than it did). `isKept(counter)`: whether it is counted now.
 */
export const givesMore = (was, badge, { now = Date.now(), isKept = () => true } = {}) => {
  if (!badge.isOn || badge.counter === null || !isKept(badge.counter)) return null;
  const isToStart = startOf(badge) > now;
  const wasCounted = was.isOn && was.counter === badge.counter && (isToStart || startOf(was) <= now);
  if (asksForLess(wasCounted ? was : null, badge)) return isToStart ? "start" : "now";
  return isToStart && startOf(badge) < startOf(was) && untilOf(badge) > -Infinity ? "start" : null;
};

// ─── What somebody else changed ───

const sameTime = (a, b) => (a && b ? Date.parse(a) === Date.parse(b) : !a === !b);
const LEVEL_PARTS = ["needed", "unit", "did", "hint", "image", "smallImage", "giftFrame"];

/**
 * What differs between a badge as it was read and as it is stored now, of what the form shows: ["name", "ends", …], a
 * level by its number. Whether it is on isn't among them: that is the list's to change, and always the server's; nor is
 * how many have it.
 */
export const changedParts = (was, now) => {
  const parts = ["name", "description", "group", "order", "hidden", "counter"].filter((part) => was[part] !== now[part]);
  if (!sameTime(was.startsAt, now.startsAt)) parts.push("starts");
  if (!sameTime(was.endsAt, now.endsAt)) parts.push("ends");
  for (let index = 0; index < Math.max(was.levels.length, now.levels.length); index += 1) {
    const [a, b] = [was.levels[index], now.levels[index]];
    if (!a || !b || LEVEL_PARTS.some((part) => (a[part] ?? null) !== (b[part] ?? null))) parts.push(index + 1);
  }
  return parts;
};

/**
 * The server's refusal of a badge, by the form's fields: { fields: { name: message, … }, levels: [message, …], message }.
 * It says which level is wrong but not which of its fields, so that stands over the level; what is under no field is the
 * whole form's `message`.
 */
export const refusalOf = (error) => {
  if (error?.code === "BadgeExists") return { fields: { key: error.message }, levels: [], message: null };
  const fields = {};
  const levels = [];
  for (const [path, messages] of Object.entries(error?.details?.validationErrors ?? {})) {
    const message = [messages].flat().find((one) => typeof one === "string");
    const [, name, index] = path.match(/^(?:badge\.)?([A-Za-z]+)(?:\[(\d+)\])?/i) ?? [];
    if (!name || !message) continue;
    const field = { startsat: "starts", endsat: "ends" }[name.toLowerCase()] ?? name.toLowerCase();
    if (field === "levels" && index !== undefined) levels[Number(index)] ??= message;
    else fields[field] ??= message;
  }
  const isPlaced = Object.keys(fields).length > 0 || levels.length > 0;
  return { fields, levels, message: isPlaced ? null : (error?.message ?? null) };
};

// ─── Pictures ───

/** What is wrong with a picked file ({ type, size }) of `width` by `height`, as a string's name; null when it can be sent. */
export const pictureProblem = ({ type, size }, { width, height } = {}) => {
  if (!PICTURE_TYPES.includes(type)) return { name: "pictureType" };
  if (size > PICTURE_BYTES) return { name: "pictureBig" };
  if (width === undefined) return null;
  if (width !== height) return { name: "pictureSquare", width, height };
  return width < PICTURE_SIDES[0] || width > PICTURE_SIDES[1] ? { name: "pictureSide" } : null;
};

// ─── Members ───

/** The user names typed: apart by spaces, commas or lines, with or without their @, each once. */
export const namesTyped = (text) => [
  ...new Map(
    String(text ?? "")
      .split(/[\s,،;؛]+/)
      .map((name) => name.replace(/^@+/, ""))
      .filter(Boolean)
      .map((name) => [name.toLowerCase(), name])
  ).values(),
];

/** Whether a failure leaves open what the server did: it never answered, or broke while it did. */
export const isUnsure = (error) => (!error?.status && error?.code !== "Offline") || error.status >= 500;

/** The session ended: the token is too old, or it was signed out everywhere. */
export const isSignedOut = (error) => error?.status === 401;
