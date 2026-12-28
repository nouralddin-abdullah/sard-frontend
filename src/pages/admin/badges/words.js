import { formatDateInline, formatDayTime, formatNumber } from "../../../ui/format";
import { isKnownCounter, isSignedOut, isUnsure } from "./badge-rules";
import { momentOf } from "./badge-times";

/** A name inside a sentence: kept apart, so that a Latin one doesn't turn the words around it. */
export const isolated = (text) => `\u2068${text}\u2069`;

/** What a counter is called; one this page has no words for (a newer server's), by its own name. */
export const counterName = (t, counter) => {
  if (!counter) return t("admin.badges.givenOnly");
  return isKnownCounter(counter) ? t(`admin.badges.counters.${counter}.name`) : counter;
};

/** «12 عضوًا». */
export const membersWords = (t, count) => t("admin.badges.members", { count, formatted: formatNumber(count) });

/** What a stored level asks for: «50 فصلًا», «كل الأنواع», or null where no number says it: only given, or for a day. */
export const levelAsks = (t, badge, level) => {
  if (!badge.counter || badge.counter === "joined-before") return null;
  if (!level.needed) return t("admin.badges.allGenres");
  return [formatNumber(level.needed), level.unit ?? badge.unit].filter(Boolean).join("\u00A0");
};

/** The names of members, for a sentence: «@salma_a، @hana». */
export const handles = (names) => names.map((name) => isolated(`@${name}`)).join("، ");

/** The same where there may be two hundred: names up to three, then how many, «12 عضوًا». */
export const whoWords = (t, names) => (names.length > 3 ? membersWords(t, names.length) : handles(names));

/**
 * A badge's start or its end (`isEnd`) for a sentence: «2 يناير 2027», «نهاية 31 يناير 2027», or with its hour, «31 يناير في
 * 6:30 م», when it isn't a whole day's.
 */
export const momentWords = (t, iso, isEnd) => {
  const { date, hasTime } = momentOf(iso, isEnd);
  if (hasTime) return formatDayTime(date);
  const day = formatDateInline(date);
  return isEnd ? t("admin.badges.state.endOf", { day }) : day;
};

/**
 * Why something failed: the server's words but for what it can't say itself. `isChange`: it was to change something, so
 * without an answer nobody knows whether it did.
 */
export const failureWords = (t, error, { isChange = true } = {}) => {
  if (isSignedOut(error)) return t("admin.badges.signedOut.action");
  return isChange && isUnsure(error) ? t("admin.badges.unsure") : error.message;
};
