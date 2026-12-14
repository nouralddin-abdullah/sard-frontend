// A genre page's URL parameters (docs/design/web-design-system.md §16; docs/seo/worker-and-routes.md): ?page=N (1-based,
// its own page with its own canonical), ?sorting= and ?completed= (filtered views, whose canonical is page 1). The page
// reads its state from the URL, so the pagination can be real links.

export const DEFAULT_SORTING = "popular";
/** The API's sortings, in the order the page offers them (the app's genre screen). */
export const SORTINGS = ["popular", "rating", "most_reviewed", "newest", "new", "trending", "top_rated"];
export const PAGE_SIZE = 20;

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
