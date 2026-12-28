import { formatNumber } from "../../ui/format.js";

// What the badges' pages and the profile's strip work out from the API's answers (GET /api/badges/me and
// /api/User/{userName}/badges), without React. A badge of hers: { key, name, description, group, level (0: not earned),
// value, next: { level, needed, have, unit, hint } | null, levels: [{ level, needed, unit, did, hint, image, smallImage,
// earnedAt }] }. One of another member's: { key, name, group, level, levels (how many), did, earnedAt, image, smallImage }.

/** The parts of the page, which its chips go by. */
const GROUPS = ["reading", "writing", "community"];

export const isEarned = (badge) => badge.level > 0;

export const earnedOf = (badges) => (badges ?? []).filter(isEarned);

/** Those there is a badge of, in the page's order: a part without one gets no chip. */
export const groupsOf = (badges) => GROUPS.filter((group) => badges.some((badge) => badge.group === group));

/** The level whose picture stands for the badge: hers, or the first one there is to reach. */
export const shownLevel = (badge) =>
  [...badge.levels].reverse().find((level) => level.level <= badge.level) ?? badge.levels[0];

/** What is beside her name with this badge, as the API gives it with every name. */
export const wornOf = (badge) => ({ key: badge.key, level: badge.level, name: badge.name, image: shownLevel(badge).smallImage });

/** «المستوى 2 من 4», or null for a badge of one level, which has none to speak of. */
export const levelWords = (t, level, levels) => (levels > 1 && level > 0 ? t("badges.levelOf", { level, levels }) : null);

/** «137 من 200 فصل». */
export const progressWords = (t, { have, needed, unit }) =>
  [t("badges.progress", { have: formatNumber(have), needed: formatNumber(needed) }), unit].filter(Boolean).join("\u00A0");

/** How to get one she hasn't: how far she is once she has begun («3 من 5 تعليقات»), before that the server's hint. */
export const wayTo = (t, badge) => {
  if (badge.next?.have > 0) return progressWords(t, badge.next);
  return badge.next?.hint || badge.levels[0].hint;
};

/** The line under a badge of hers in the grid. */
export const lineOf = (t, badge) => {
  if (!isEarned(badge)) return wayTo(t, badge);
  return levelWords(t, badge.level, badge.levels.length) ?? shownLevel(badge).did;
};

/**
 * What a level asks for, under its picture: { number, unit }. 0 is a number nobody can reach yet; a badge that is only
 * given (nothing is counted for it: `value` is null) has no numbers, so its levels are told by their own.
 */
export const levelAsks = (t, badge, level) => {
  if (badge.value === null || badge.value === undefined) return { number: t("badges.level", { level: level.level }), unit: null };
  if (!(level.needed > 0)) return { number: t("badges.all"), unit: null };
  return { number: formatNumber(level.needed), unit: level.unit };
};

const STRIP = 5;

/**
 * The profile's strip from her own page: the first five she has, or, while she has none, the first there are, in grey;
 * `count` of those she has, and whether she keeps them to herself (`hidden`).
 */
export const ownStrip = ({ badges, onProfile }) => {
  const earned = earnedOf(badges);
  return {
    pictures: (earned.length ? earned : badges).slice(0, STRIP).map((badge) => ({ key: badge.key, image: shownLevel(badge).image })),
    count: earned.length,
    hidden: onProfile === false && earned.length > 0,
  };
};

/** The same from what another member has. */
export const memberStrip = ({ badges }) => ({
  pictures: badges.slice(0, STRIP).map(({ key, image }) => ({ key, image })),
  count: badges.length,
  hidden: false,
});
