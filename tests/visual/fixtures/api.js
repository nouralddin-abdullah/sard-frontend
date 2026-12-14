import { readFileSync } from "node:fs";
import { apiAnswer as seoMetaAnswer } from "../../seo-meta/harness.js";
import { HOME_NOVELS, READING_PROGRESS } from "./home.js";

// Fixed API answers for the visual harness (tests/visual/), in the style of tests/seo-meta/harness.js. Each phase adds
// the endpoints its pages call. The JSON files are snapshots of the shapes the production API returns (taken from the
// seo-meta fixtures); nothing here ever reaches the real API.
//
// Phase 0C (the shell) renders real pages around the header and footer: whatever is not listed here is answered from
// the seo-meta fixtures (the novel, the chapter, the genre pages, the profile...), so both suites read the same data.
// The member's own endpoints answer only with a token (a signed-in run sets the cookie), and say whether she is an
// author, how many notifications are unread and whether she is reading something (`session` below).
//
// Phase 1A (the home): the site-wide rankings list the 30 novels of fixtures/home.js, so every home section fills.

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

/**
 * The signed-in member of a run (tests set it with setSession before the page loads): `author` (has she written a
 * novel: the studio pen), `unread` (notifications) and `reading` (novels in progress: the home's «أكمل القراءة»).
 * Without a token cookie the app never calls these.
 */
const session = { author: false, unread: 0, reading: false };
export const setSession = (next) => Object.assign(session, { author: false, unread: 0, reading: false }, next);

/** my-profile: the fixture member as the API answers her own profile. */
export const ME = {
  id: USER.id,
  displayName: USER.displayName,
  userName: USER.userName,
  userBio: USER.userBio,
  createdAt: USER.createdAt,
  // No photo: the avatar shows her initial, which reads in a screenshot (the harness serves images as one pixel).
  profilePhoto: null,
  profileBanner: null,
  reviewsCount: USER.reviewsCount,
  commentsCount: USER.commentsCount,
  libraryNovelsCount: USER.libraryNovelsCount,
  facebookUrl: null,
  twitterUrl: null,
  discordUrl: null,
  totalFollowing: USER.totalFollowing,
  totalFollowers: USER.totalFollowers,
  hasPassword: true,
};

/** The member's reading lists. */
export const MY_LISTS = [
  { id: "7a1c2e3f-0000-4000-8000-000000000001", name: "روايات أحببتها", isPublic: true, novelsCount: 4, followersCount: 2 },
  { id: "7a1c2e3f-0000-4000-8000-000000000002", name: "للقراءة لاحقًا", isPublic: false, novelsCount: 1, followersCount: 0 },
];

const suggestion = (novel) => ({ id: novel.id, title: novel.title, slug: novel.slug, coverImageUrl: novel.coverImageUrl });

// [path pattern, answer(match, url)] for GET requests. The answer is the JSON body (status 200) or { status, body }.
const ROUTES = [
  [/^\/api\/genre$/, () => GENRES],
  [/^\/api\/competition$/, () => COMPETITIONS],
  [/^\/api\/rankings\/site-wide\/(Trending|NewArrivals|AllTime)$/, ([, ranking], url) => {
    // Each ranking in its own order, so the home's sections differ.
    const order = { Trending: HOME_NOVELS, NewArrivals: [...HOME_NOVELS].reverse(), AllTime: [...HOME_NOVELS].slice(4) };
    return paged(order[ranking].slice(0, size(url, 20)));
  }],
  [/^\/api\/User\/my-profile$/, () => ME],
  [/^\/api\/notifications\/unread-count$/, () => ({ unreadCount: session.unread })],
  // The studio pen asks for one work; the dashboard asks for a page of them.
  [/^\/api\/myworks$/, (_, url) => (session.author ? paged([], 1, size(url, 9), 1, 3) : paged([], 1, size(url, 9), 0, 0))],
  [/^\/api\/search\/suggest$/, (_, url) => {
    const query = (url.searchParams.get("query") || "").trim();
    return NOVELS.filter((novel) => novel.title.includes(query)).slice(0, 5).map(suggestion);
  }],
  // Her reading lists (the add-to-list sheet).
  [/^\/api\/readinglist\/my-lists$/, (_, url) => paged(MY_LISTS, 1, size(url, 12))],
  // A signed-in home: nothing read yet, or three novels in progress (session.reading).
  [/^\/api\/library\/reading-progress$/, (_, url) =>
    session.reading ? paged(READING_PROGRESS, 1, size(url, 6)) : paged([], 1, size(url, 6), 0, 0)],
  // Her progress in one novel (the novel page, signed in): not started.
  [/^\/api\/library\/novel\/[^/]+\/progress$/, () => ({ hasProgress: false, progress: null })],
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
  return seoMetaAnswer(method, url);
};
