import { toUtcIso } from "../../utils/date.js";

// What the notifications page decides from the API's data alone: where a notification leads, the actor's name in its
// sentence, and the date groups the list is shown in (docs/design/web-design-system.md §11.15). Unit tests:
// notification-list.test.js.

/**
 * Where a notification leads: its actionUrl, as the page always opened (the server writes it per type: the chapter of
 * a chapter comment, reply, like or new chapter; the commented post's author profile; the novel of a review, gift or
 * early-access subscription; the follower's profile; the followed list). A novel's slug is frozen in that link when it
 * is written and changes when the novel is renamed, so when the API gives the novel's current slug (novelSlug: gifts,
 * subscriptions, reviews, review likes, new chapters) the link uses it: the same novel and chapter, without the
 * renamed-slug lookup. A notification without a link of this site opens the notifications page, as the server's own
 * fallback does.
 */
export const notificationHref = (notification) => {
  // A path on this site only: "//host" and "/\host" (which browsers read as "//host") would leave it.
  const url = typeof notification?.actionUrl === "string" && /^\/(?![/\\])/.test(notification.actionUrl)
    ? notification.actionUrl
    : "/notifications";
  const slug = notification?.novelSlug;
  const match = url.match(/^\/novel\/([^/?#]+)(.*)$/);
  if (!slug || !match) return url;
  let frozen = match[1];
  try {
    frozen = decodeURIComponent(frozen);
  } catch {
    // A malformed escape: compare it as it is.
  }
  return frozen === slug ? url : `/novel/${slug}${match[2]}`;
};

/**
 * The sentence split around the actor's name, so the name can be bold (§11.15): { name, rest } when the message starts
 * with actorDisplayName («نور أرسل وردة…»), else { name: null, rest: message } (a new chapter's «فصل جديد في…»).
 */
export const splitActor = (notification) => {
  const message = String(notification?.message ?? "");
  const name = String(notification?.actorDisplayName ?? "").trim();
  if (name && message.startsWith(name) && message.length > name.length) {
    return { name, rest: message.slice(name.length) };
  }
  return { name: null, rest: message };
};

/**
 * The notifications of every loaded page, each once, in order. The API pages by offset, so a notification that comes
 * in before «عرض المزيد» pushes the last one of page 1 onto page 2; it is shown once (its first place).
 */
export const uniqueNotifications = (pages) => {
  const seen = new Set();
  const out = [];
  for (const page of pages ?? []) {
    for (const item of page?.notifications ?? []) {
      if (!item?.id || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
};

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (time) => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const months = new Intl.DateTimeFormat("ar", { numberingSystem: "latn", month: "long", year: "numeric" });

/**
 * The group a notification's date falls in, in the reader's time zone: "today", "yesterday", "week" (the five days
 * before yesterday: آخر 7 أيام), else its month ("2026-11"). The API's dates are UTC with or without the "Z".
 */
export const groupOf = (createdAt, now = Date.now()) => {
  const iso = toUtcIso(createdAt);
  const time = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(time)) return "today";
  const today = startOfDay(now);
  // Calendar days apart, rounded: a daylight-saving change makes one day 23 or 25 hours.
  const days = Math.round((today - startOfDay(time)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return "week";
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

/** A month group's heading: «نوفمبر 2026». */
export const monthHeading = (key) => {
  const [year, month] = key.split("-").map(Number);
  return months.format(new Date(year, month - 1, 1));
};

/**
 * The list in its groups, in the API's order (newest first): [{ key, items }], each group once. The groups follow
 * each other as the dates do; an out-of-order item joins its group's earlier run rather than starting another.
 */
export const groupNotifications = (items, now = Date.now()) => {
  const groups = [];
  const byKey = new Map();
  for (const item of items ?? []) {
    if (!item) continue;
    const key = groupOf(item.createdAt, now);
    let group = byKey.get(key);
    if (!group) {
      group = { key, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
};
