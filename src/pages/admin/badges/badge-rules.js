// What the admins' badges page works out without React: which view an address asks for, a badge as its form's fields, what
// is wrong with them, and what is sent. A badge as the API gives it (GET /api/admin/badges): { key, name, description,
// group, counter (null: only given by hand), unit, hidden, startsAt, endsAt, order, isOn, members, levels: [{ level,
// needed (0: all there are), unit, did, hint, image, smallImage, imageUrl, smallImageUrl, members }] }.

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

const pad = (number) => String(number).padStart(2, "0");

/** An instant as <input type="datetime-local"> takes it, in this computer's time; "" for none. */
export const localTime = (iso) => {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** What is in such a field as an instant (UTC). `was` is what it came from: untouched, it stays to the second. */
const instantOf = (text, was) => {
  if (!text) return null;
  if (was && localTime(was) === text) return was;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export const emptyLevel = () => ({ needed: "", all: false, unit: "", did: "", hint: "", image: "", smallImage: "", imageUrl: "", smallImageUrl: "" });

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
  starts: "",
  ends: "",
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
  starts: localTime(badge.startsAt),
  ends: localTime(badge.endsAt),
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
  })),
});

/** Whether this level of the draft asks for all there are: only the last one of the genres' can. */
export const asksForAll = (draft, index) => draft.levels[index].all && canAskForAll(draft.counter) && index === draft.levels.length - 1;

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isEmpty = (text) => !text.trim();

/**
 * What is wrong with a draft, by field, as names of strings (admin.badges.problems.*) with what goes into them: the
 * server's own rules, so that nothing is sent that it would refuse. Null when nothing is. `isOn`: the badge is on.
 */
export const problemsOf = (draft, { isNew, isOn = false }) => {
  const problems = {};
  const say = (field, name, values) => (problems[field] ??= { name, ...values });
  if (isNew && !(draft.key.length <= LIMITS.key && KEY.test(draft.key))) say("key", "key");
  if (isEmpty(draft.name)) say("name", "name");
  if (draft.name.trim().length > LIMITS.name) say("name", "nameLong");
  if (isEmpty(draft.description)) say("description", "description");
  if (draft.description.trim().length > LIMITS.description) say("description", "descriptionLong");
  if (numberTyped(draft.order) === null) say("order", "order");
  if (draft.starts && draft.ends && draft.ends <= draft.starts) say("ends", "ends");
  if (isOn && needsEnd(draft.counter) && !draft.ends) say("ends", "endsMissing");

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
  startsAt: instantOf(draft.starts, was?.startsAt),
  endsAt: instantOf(draft.ends, was?.endsAt),
  order: numberTyped(draft.order),
  isOn: was?.isOn ?? false,
  levels: draft.levels.map((level, index) => ({
    needed: draft.counter === null || asksForAll(draft, index) ? 0 : numberTyped(level.needed),
    unit: level.unit.trim() || null,
    did: level.did.trim(),
    hint: level.hint.trim(),
    image: level.image,
    smallImage: level.smallImage,
  })),
});

/**
 * Whether saving `badge` in place of `was` gives it to more members by itself: it is on and counts something, and it counts
 * something else, asks for less, has a level more, or ends later.
 */
export const givesMore = (was, badge) => {
  if (!badge.isOn || badge.counter === null) return false;
  if (badge.counter !== was.counter) return true;
  const asks = (level) => level.needed || Infinity;
  if (badge.levels.some((level, index) => !was.levels[index] || asks(level) < asks(was.levels[index]))) return true;
  return Boolean(was.endsAt) && (!badge.endsAt || Date.parse(badge.endsAt) > Date.parse(was.endsAt));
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

/** Whether the server refuses the visitor: signed out, or no admin. */
export const isRefused = (error) => error?.status === 401 || error?.status === 403;
