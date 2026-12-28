import { formatNumber } from "../../../ui/format";
import { isKnownCounter } from "./badge-rules";

/** A name inside a sentence: kept apart, so that a Latin one doesn't turn the words around it. */
export const isolated = (text) => `\u2068${text}\u2069`;

/** What a counter is called; one this page has no words for (a newer server's), by its own name. */
export const counterName = (t, counter) => {
  if (!counter) return t("admin.badges.givenOnly");
  return isKnownCounter(counter) ? t(`admin.badges.counters.${counter}.name`) : counter;
};

/** «12 عضوًا». */
export const membersWords = (t, count) => t("admin.badges.members", { count, formatted: formatNumber(count) });

/** What a stored level asks for: «50 فصلًا», «كل الأنواع», or null for a badge that is only given. */
export const levelAsks = (t, badge, level) => {
  if (!badge.counter) return null;
  if (!level.needed) return t("admin.badges.allGenres");
  return [formatNumber(level.needed), level.unit ?? badge.unit].filter(Boolean).join("\u00A0");
};

/** The names of members, for a sentence: «@salma_a، @hana». */
export const handles = (names) => names.map((name) => isolated(`@${name}`)).join("، ");
