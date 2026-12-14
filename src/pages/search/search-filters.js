// The search page's filters and sorting (the API's values: GET /api/search/novels). They live in the page's state, not
// in the URL, as before the redesign: only ?q= is a URL parameter of /search (docs/design/web-design-system.md §16).

export const SORTS = ["Relevance", "Newest", "LastUpdated", "MostPopular", "HighestRated", "MostReviewed"];
export const CHAPTER_RANGES = ["Range_1_10", "Range_10_20", "Range_20_50", "Range_50_Plus"];
export const DEFAULT_SORT = "Relevance";

/** No filter, the default order. */
export const NO_FILTERS = Object.freeze({ sort: DEFAULT_SORT, genres: [], chapterRanges: [], completed: false });

/** The hook's arguments for a set of filters (useSearchNovels). */
export const searchArgs = (filters) => ({
  genres: filters.genres,
  chapterRanges: filters.chapterRanges,
  status: filters.completed ? "Completed" : "",
  sortBy: filters.sort,
});

/** How many filters are on (the sort counts once it is not the default): the number on the «تصفية وترتيب» button. */
export const activeCount = (filters) =>
  filters.genres.length + filters.chapterRanges.length + (filters.completed ? 1 : 0) + (filters.sort !== DEFAULT_SORT ? 1 : 0);

/** Whether only the narrowing filters are off (the sort aside): the empty state then suggests other words, not less filtering. */
export const isNarrowed = (filters) => filters.genres.length > 0 || filters.chapterRanges.length > 0 || filters.completed;

/** `list` with `value` added, or taken out when it was there. */
export const toggle = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

/**
 * The filters that are on, in the order the sheet shows them, each with what removes it: the chips under the toolbar.
 * `label(kind, value)` writes each one ("sort" | "completed" | "chapters" | "genre").
 */
export const activeChips = (filters, label) => [
  ...(filters.sort !== DEFAULT_SORT
    ? [{ key: `sort-${filters.sort}`, label: label("sort", filters.sort), without: { ...filters, sort: DEFAULT_SORT } }]
    : []),
  ...(filters.completed
    ? [{ key: "completed", label: label("completed"), without: { ...filters, completed: false } }]
    : []),
  ...filters.chapterRanges.map((range) => ({
    key: `chapters-${range}`,
    label: label("chapters", range),
    without: { ...filters, chapterRanges: filters.chapterRanges.filter((item) => item !== range) },
  })),
  ...filters.genres.map((genre) => ({
    key: `genre-${genre}`,
    label: label("genre", genre),
    without: { ...filters, genres: filters.genres.filter((item) => item !== genre) },
  })),
];
