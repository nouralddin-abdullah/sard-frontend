// The author's chapter list on the work page (GET /api/myworks/{workId}/chapters, every chapter, drafts too, in her
// order): what each chapter is (published, a draft, a draft scheduled to publish itself, #77), the counts, the search,
// filter and sort the list offers, and the order she drags or moves chapters into before saving it
// (PATCH /api/myworks/{workId}/chapters takes every chapter's id). Plain functions: chapter-list.test.js.

import { normalizeArabic } from "../../../utils/arabic-text.js";
import { chapterDate, chapterDateLabel } from "../../../utils/chapter-date.js";

/** The list from the API: an array (today), or a page's `items`. */
export const normalizeChapters = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

export const isPublished = (chapter) => String(chapter?.status ?? "").toLowerCase() === "published";

/** "published", "scheduled" (a draft with a publishAt, #77) or "draft". */
export const chapterKind = (chapter) => {
  if (isPublished(chapter)) return "published";
  return chapter?.publishAt ? "scheduled" : "draft";
};

/** How many are published, scheduled and drafts (a scheduled chapter is not counted as a draft too). */
export const chapterCounts = (chapters) => {
  const counts = { total: chapters.length, published: 0, scheduled: 0, drafts: 0 };
  for (const chapter of chapters) {
    const kind = chapterKind(chapter);
    if (kind === "published") counts.published += 1;
    else if (kind === "scheduled") counts.scheduled += 1;
    else counts.drafts += 1;
  }
  return counts;
};

export const FILTERS = ["all", "published", "draft"];
export const SORTS = ["sequence", "recent"];
export const DEFAULT_VIEW = { filter: "all", search: "", sort: "sequence" };

const dateValue = (chapter) => {
  const date = chapterDate(chapter);
  return date ? Date.parse(date) : 0;
};

/**
 * The chapters the list shows, each with its place in her order (`index`): filtered ("published", or "draft", which
 * holds the scheduled ones, as they are drafts until they come out), searched by title (Arabic folded: tashkeel,
 * hamzas, ta marbuta, alif maqsura), and sorted by her order or newest first (by when each came out, or was written).
 */
export const visibleChapters = (chapters, { filter = "all", search = "", sort = "sequence" } = {}) => {
  const term = normalizeArabic(search);
  let entries = chapters.map((chapter, index) => ({ chapter, index }));
  if (filter === "published") entries = entries.filter(({ chapter }) => isPublished(chapter));
  else if (filter === "draft") entries = entries.filter(({ chapter }) => !isPublished(chapter));
  if (term) entries = entries.filter(({ chapter }) => normalizeArabic(chapter.title).includes(term));
  if (sort === "recent") entries = [...entries].sort((a, b) => dateValue(b.chapter) - dateValue(a.chapter));
  return entries;
};

/** Reordering works on the whole list in her order: no filter, no search, the sequence sort. */
export const canReorder = ({ filter = "all", search = "", sort = "sequence" } = {}) =>
  filter === "all" && sort === "sequence" && !search.trim();

/** A copy of `list` with the item at `from` moved to `to` (its index once moved); the same list when it can't move. */
export const moveItem = (list, from, to) => {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

export const sameOrder = (a = [], b = []) => a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * Her unsaved order kept over a list that changed meanwhile (a chapter deleted, one added in another tab): the ids
 * still there in her order, then the new ones in the server's. Null `local` (nothing moved) is the server's order.
 */
export const mergeOrder = (local, server) => {
  if (!local) return server;
  const known = new Set(server);
  const kept = local.filter((id) => known.has(id));
  const keptSet = new Set(kept);
  return [...kept, ...server.filter((id) => !keptSet.has(id))];
};

/** The chapters in the order of `ids` (those not in it are left out). */
export const orderedBy = (chapters, ids) => {
  const byId = new Map(chapters.map((chapter) => [chapter.id, chapter]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
};

/**
 * The date line of a chapter in her list: a scheduled draft's coming publish ({ kind: "scheduled", at }), or "due" once
 * its time has passed (the server publishes it at its next run: «يُنشر خلال لحظات», never "late"); otherwise when it came
 * out or was written ({ kind: "dated", at, label: "نُشر" | "أُنشئ" | null }, chapter-date.js), or nothing.
 */
export const chapterTimeline = (chapter, now = Date.now()) => {
  if (chapterKind(chapter) === "scheduled") {
    const at = Date.parse(chapter.publishAt);
    if (Number.isFinite(at)) return at > now ? { kind: "scheduled", at: new Date(at).toISOString() } : { kind: "due" };
  }
  const at = chapterDate(chapter);
  if (!at) return { kind: "none" };
  return { kind: "dated", at, label: chapterDateLabel(chapter) };
};
