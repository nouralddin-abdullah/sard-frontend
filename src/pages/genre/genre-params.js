// A genre page's URL parameters (docs/design/web-design-system.md §16; docs/seo/worker-and-routes.md): ?page=N (1-based,
// its own page with its own canonical), ?sorting= and ?completed= (filtered views, whose canonical is page 1). The page
// reads its state from the URL, so the pagination can be real links.

export const DEFAULT_SORTING = "popular";
/** The API's sortings, in the order the page offers them (the app's genre screen). */
export const SORTINGS = ["popular", "rating", "most_reviewed", "newest", "new", "trending", "top_rated"];
export const PAGE_SIZE = 20;

/**
 * The sortings the API answers from its precalculated ranking lists (the backend's GetNovelsInGenreQueryHandler): each
 * is a chosen part of the genre's novels (only novels with a published chapter; «الأفضل» needs three), not all of them,
 * so such a view can be empty while the genre has novels of that status.
 */
export const RANKED_SORTINGS = ["new", "trending", "top_rated"];

/**
 * What an empty grid says, and the one way out it offers (`next`, the view to change to): "list" when a ranking list has
 * none of them (the same status under the default sorting), "status" when the genre has none of that status (every
 * status), "genre" when the genre has no novels at all (nothing to offer).
 */
export const emptyView = ({ sorting, completed }) => {
  if (RANKED_SORTINGS.includes(sorting)) return { kind: "list", next: { sorting: DEFAULT_SORTING } };
  if (completed === true || completed === false) return { kind: "status", next: { completed: null } };
  return { kind: "genre", next: null };
};

/** ?page as a page number: anything that isn't a whole number from 1 is page 1. */
export const pageFrom = (value) => {
  const page = Number.parseInt(value, 10);
  return page > 0 ? page : 1;
};

/** ?completed as the API's IsCompleted: true, false, or null (both). */
export const completedFrom = (value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
};

/** The view's parameters as the page writes them: the defaults left out (page 1, «الأكثر شعبية», both statuses). */
export const genreParams = ({ page, sorting, completed }) => {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  if (sorting && sorting !== DEFAULT_SORTING) params.set("sorting", sorting);
  if (completed !== null && completed !== undefined) params.set("completed", String(completed));
  return params;
};

/** Whether two query strings hold the same parameters, whatever their order. */
export const sameParams = (a, b) => {
  const sorted = (params) => [...new URLSearchParams(params).entries()].map(([k, v]) => `${k}=${v}`).sort().join("&");
  return sorted(a) === sorted(b);
};
