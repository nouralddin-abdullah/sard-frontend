// What the frames' shop and the profile's way to it work out from the API's answers (GET /api/frames), without React. A
// frame: { key, name, line, shelf, price (null: not for sale), image (moving), stillImage, owned, onSale, badge: { key, name,
// level, levels, hint } | null (the badge whose level gives it) }.

const SHELF = "shelf:";
export const ALL = "all";
export const MINE = "mine";
export const EARNED = "earned";

/** The shop's address, at one of its frames. */
export const framePath = (key) => (key ? `/frames?frame=${encodeURIComponent(key)}` : "/frames");

/** The page's parts, which its chips go by: all, a member's own, the shelves in the order of their first frame, what badges give. */
export const partsOf = (frames, { isMember }) => [
  ALL,
  ...(isMember ? [MINE] : []),
  ...new Set(frames.filter((frame) => frame.shelf).map((frame) => SHELF + frame.shelf)),
  ...(frames.some((frame) => frame.badge) ? [EARNED] : []),
];

/** The shelf's own name of such a part, or null for the parts that the page names. */
export const shelfOf = (part) => (part.startsWith(SHELF) ? part.slice(SHELF.length) : null);

export const framesIn = (frames, part) => {
  if (part === MINE) return frames.filter((frame) => frame.owned);
  if (part === EARNED) return frames.filter((frame) => frame.badge);
  if (part === ALL) return frames;
  return frames.filter((frame) => frame.shelf === shelfOf(part));
};

/** The frame on the large picture: the one she asked for, or what she wears, or the first there is. */
export const chosenFrame = ({ frames, worn }, wanted) =>
  frames.find((frame) => frame.key === wanted) ?? frames.find((frame) => frame.key === worn) ?? frames[0] ?? null;

/** How many points she is short of for this price: 0 when she can pay it. Below zero is what she owes first. */
export const missingPoints = (price, balance) => Math.max(0, Math.ceil(price - (Number(balance) || 0)));

/**
 * What can be done with a frame, which its button says: "takeOff", "putOn", "buy", "save" (too few points), "signIn" (a
 * guest), or null for one that only a badge gives.
 */
export const actionOf = (frame, { isMember, balance, worn }) => {
  if (frame.owned) return frame.key === worn ? "takeOff" : "putOn";
  if (frame.price === null || frame.price === undefined) return null;
  if (!isMember) return "signIn";
  return missingPoints(frame.price, balance) > 0 ? "save" : "buy";
};

/**
 * How far she is to the level that gives a frame, from her own badges (GET /api/badges/me): { have, needed, unit }, or null
 * where that isn't known or isn't counted.
 */
export const wayToFrame = (badges, given) => {
  const badge = badges?.find((one) => one.key === given?.key);
  const level = badge?.levels.find((one) => one.level === given.level);
  const count = badge?.now ?? badge?.value;
  if (!level || !(level.needed > 0) || !Number.isFinite(count)) return null;
  return { have: Math.min(count, level.needed), needed: level.needed, unit: level.unit };
};
