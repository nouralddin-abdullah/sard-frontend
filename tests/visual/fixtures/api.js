import { readFileSync } from "node:fs";

// Fixed API answers for the visual harness (tests/visual/), in the style of tests/seo-meta/harness.js. Each phase adds
// the endpoints its pages call. The JSON files are snapshots of the shapes the production API returns (taken from the
// seo-meta fixtures); nothing here ever reaches the real API.

export const API_HOST = "api-sareed.runasp.net";

const fixture = (name) => JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url), "utf8"));

const GENRES = fixture("genres");
const NOVELS = fixture("novels");
const COMPETITIONS = fixture("competitions");
const USER = fixture("user");

/** A page of a paged list, shaped like the API's. */
export const paged = (items, pageNumber = 1, pageSize = 20, totalPages = 1, totalItemsCount = items.length) => ({
  items,
  totalPages,
  totalItemsCount,
  itemsFrom: (pageNumber - 1) * pageSize + 1,
  itemsTo: (pageNumber - 1) * pageSize + items.length,
});

const size = (url, fallback) => Number(url.searchParams.get("PageSize") || url.searchParams.get("pageSize")) || fallback;

// [path pattern, answer(match, url)] for GET requests. The answer is the JSON body (status 200) or { status, body }.
const ROUTES = [
  [/^\/api\/genre$/, () => GENRES],
  [/^\/api\/competition$/, () => COMPETITIONS],
  [/^\/api\/rankings\/site-wide\/(Trending|NewArrivals|AllTime)$/, (_, url) => paged(NOVELS.slice(0, size(url, 20)))],
  [/^\/api\/User\/([^/]+)$/, ([, name]) =>
    String(name).toLowerCase() === USER.userName.toLowerCase() ? USER : { status: 404, body: {} }],
];

/** The fixture for a GET to the API, or null when there is none. Any other method has no fixture. */
export const apiAnswer = (method, url) => {
  if (method !== "GET") return null;
  const path = decodeURIComponent(url.pathname);
  for (const [pattern, answer] of ROUTES) {
    const match = path.match(pattern);
    if (!match) continue;
    const result = answer(match, url);
    return result && typeof result === "object" && "status" in result && "body" in result
      ? result
      : { status: 200, body: result };
  }
  return null;
};
