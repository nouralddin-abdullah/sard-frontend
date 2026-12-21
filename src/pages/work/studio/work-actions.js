// What she does to a whole novel from the work page (the app's «⋮» on its workspace): hide it from readers, publish it
// again, delete it. The rules behind the dialogs and the caches, as plain functions: work-actions.test.js.

import { matchKey, normalizeArabic } from "../../../utils/arabic-text.js";

/**
 * Whether what she typed is the novel's title, as the delete's strong confirmation asks: matched as the site matches
 * titles (tashkeel, alef forms, ة/ه, ى/ي, case and spaces don't matter, as in the app), and also by its letters and
 * digits alone, so an emoji or a mark she can't type on her keyboard doesn't stop her. Never for a blank title.
 */
export const titleTyped = (typed, title) => {
  const wanted = normalizeArabic(title);
  if (!wanted) return false;
  if (normalizeArabic(typed) === wanted) return true;
  const key = matchKey(title);
  return key !== "" && matchKey(typed) === key;
};

/**
 * Whether two ids name the same novel: GUIDs, which the API sends in lower case and an address can carry in capitals
 * (the page's own queries key on the address's id; the mutations on the API's).
 */
export const sameWork = (a, b) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();

/** A query of the novel's own in her studio (its page ["my-works", id], its chapters ["my-works", id, "chapters"]). */
export const isWorkQuery = (queryKey, workId) =>
  Array.isArray(queryKey) && queryKey[0] === "my-works" && sameWork(queryKey[1], workId);

/** The novel's page itself (["my-works", id]), not its chapters. */
export const isWorkPageQuery = (queryKey, workId) => isWorkQuery(queryKey, workId) && queryKey.length === 2;

/**
 * Whether a refused delete means the novel was deleted already (in the app, in another window): the API's own 404,
 * NovelNotFound. A 404 without it (a route or the host that isn't there) is a failure like any other.
 */
export const deletedAlready = (error) => error?.status === 404 && error?.code === "NovelNotFound";

const isPublished = (chapter) => String(chapter?.status ?? "").toLowerCase() === "published";

/**
 * How many of her chapters readers can read once the novel is published: counted from the chapters when they are
 * loaded (the page's list is the newest), else the novel's own count (chapterCount counts the published ones).
 */
export const publishedChapters = (work, chapters) =>
  Array.isArray(chapters) ? chapters.filter(isPublished).length : Math.max(0, Number(work?.chapterCount ?? 0) || 0);

/** The novel as it is once hidden (`hidden` true) or published (false): what the page shows before it is read again. */
export const withVisibility = (work, hidden) => (work && typeof work === "object" ? { ...work, isDraft: hidden } : work);

/**
 * A cached list of her novels (GET /api/myworks, one entry per page) without the novel deleted: its pages keep their
 * order and their count says one fewer. Anything else (a single novel, its chapters) is left as it is.
 */
export const withoutWork = (data, workId) => {
  if (!data || !Array.isArray(data.pages)) return data;
  let removed = false;
  const pages = data.pages.map((page) => {
    if (!page || !Array.isArray(page.items)) return page;
    const items = page.items.filter((item) => !sameWork(item?.id, workId));
    if (items.length === page.items.length) return page;
    removed = true;
    return { ...page, items };
  });
  if (!removed) return data;
  return {
    ...data,
    pages: pages.map((page) =>
      page && Number.isFinite(page.totalItemsCount) ? { ...page, totalItemsCount: Math.max(0, page.totalItemsCount - 1) } : page
    ),
  };
};
