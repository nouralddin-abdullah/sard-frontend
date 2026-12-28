import { numberTyped } from "../badges/badge-rules.js";
import { draftStore } from "../draft-store.js";

// What the admins' frames page works out without React: a frame as its form's fields, what is wrong with them, and what is
// sent. A frame as the API gives it (GET /api/admin/frames): { key, name, line, shelf, price (null: not for sale), image,
// stillImage, imageUrl, stillImageUrl, order, isOn, members, sold }.

// The server's limits.
export const LIMITS = { key: 40, name: 40, line: 120, shelf: 30, price: 100_000 };
export const PICTURE_ACCEPT = "image/webp";
const SIDE = 288;
const MOVING_BYTES = 2 * 1024 * 1024;
const STILL_BYTES = 100 * 1024;

/** What is typed and not saved yet (pages/admin/draft-store). */
export const { readDraft, keepDraft, dropDraft } = draftStore("sard-frame-form", (draft) => typeof draft.name === "string");

/** A new frame's form: after all the others, and off, so that it can be looked at before anybody sees it. */
export const emptyDraft = (frames = []) => ({
  key: "",
  name: "",
  line: "",
  shelf: "",
  isSold: true,
  price: "",
  order: String(Math.max(0, ...frames.map((frame) => frame.order)) + 10),
  isOn: false,
  image: "",
  stillImage: "",
  imageUrl: "",
  stillImageUrl: "",
});

/** A frame as its form's fields. */
export const draftOf = (frame) => ({
  key: frame.key,
  name: frame.name,
  line: frame.line,
  shelf: frame.shelf,
  isSold: frame.price !== null,
  price: frame.price === null ? "" : String(frame.price),
  order: String(frame.order),
  isOn: frame.isOn,
  image: frame.image,
  stillImage: frame.stillImage,
  imageUrl: frame.imageUrl,
  stillImageUrl: frame.stillImageUrl,
});

/** The shelves there are, in the shop's order. */
export const shelvesOf = (frames) => [...new Set(frames.map((frame) => frame.shelf).filter(Boolean))];

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** What is wrong with a draft, by field, as names of strings (admin.frames.problems.*); null when nothing is. */
export const problemsOf = (draft, { isNew }) => {
  const problems = {};
  if (isNew && !(draft.key.length <= LIMITS.key && KEY.test(draft.key))) problems.key = "key";
  for (const field of ["name", "line", "shelf"]) if (!draft[field].trim()) problems[field] = field;
  const price = numberTyped(draft.price);
  if (draft.isSold && !(price > 0 && price <= LIMITS.price)) problems.price = "price";
  if (numberTyped(draft.order) === null) problems.order = "order";
  for (const field of ["image", "stillImage"]) if (!draft[field]) problems[field] = field;
  return Object.keys(problems).length ? problems : null;
};

/** The frame to send, whole, from its form. */
export const frameOf = (draft) => ({
  key: draft.key,
  name: draft.name.trim(),
  line: draft.line.trim(),
  shelf: draft.shelf.trim(),
  price: draft.isSold ? numberTyped(draft.price) : null,
  image: draft.image,
  stillImage: draft.stillImage,
  order: numberTyped(draft.order),
  isOn: draft.isOn,
});

const PARTS = ["name", "line", "shelf", "price", "order", "isOn", "image", "stillImage"];

/** What differs between a frame as it was read and as it is stored now, of what the form shows. */
export const changedParts = (was, now) => PARTS.filter((part) => was[part] !== now[part]);

/** The server's refusal of a frame, by the form's fields: { fields: { name: message, … }, message }. */
export const refusalOf = (error) => {
  if (error?.code === "FrameExists") return { fields: { key: error.message }, message: null };
  const fields = {};
  for (const [path, messages] of Object.entries(error?.details?.validationErrors ?? {})) {
    const message = [messages].flat().find((one) => typeof one === "string");
    const name = path.split(".").at(-1);
    if (name && message) fields[name[0].toLowerCase() + name.slice(1)] ??= message;
  }
  return { fields, message: Object.keys(fields).length ? null : (error?.message ?? null) };
};

/** What is wrong with a picked file ({ type, size }), `moving` or still, as a string's name; null when it can be sent. */
export const pictureProblem = ({ type, size }, { width, height } = {}, moving) => {
  if (type !== PICTURE_ACCEPT) return { name: "pictureType" };
  if (size > (moving ? MOVING_BYTES : STILL_BYTES)) return { name: moving ? "movingBig" : "stillBig" };
  if (width === undefined || (width === SIDE && height === SIDE)) return null;
  return { name: "pictureSide", width, height };
};
