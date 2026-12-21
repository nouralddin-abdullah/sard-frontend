import { HOME_NOVELS } from "./home.js";

// The discover pages' API for the visual harness (Phase 2A: /search, /genre/:slug, /leaderboard, a novel's
// /supporters), answered per test with page.route after preparePage (so it is asked first; anything else falls back to
// the harness' fixtures). Shapes are the production API's (GET only, checked 2026-12-14): /api/search/novels items carry
// genre names, chapterCount and the author; /api/genre/{slug}/novels items genresList and the author; the leaderboard
// { supporters, totalCount, lastUpdated }; top-supporters a plain list. Every request is logged in `state.requests`, and
// `state.fail` makes a list answer 503 (`state.failNext` only its second page).

export const API = "https://api-sareed.runasp.net";

const MORE = [
  "قمر فوق النخيل",
  "رسائل لم تصل",
  "حارس المنارة",
  "مدينة النحاس",
  "بين سطرين",
  "الطريق إلى سمرقند",
  "ظل على الماء",
  "أغنية الريح",
  "بيت الجدة",
  "الحرف الأخير",
  "نجوم لا تنام",
  "سوق الأحلام",
  "نافذة على البحر",
  "حكايات الشتاء",
  "مرآة الغريب",
];

const hex = (n) => n.toString(16).padStart(5, "0");

/** 45 novels: the home's 30, then 15 more with their own ids, slugs and titles. */
export const DISCOVER_NOVELS = [
  ...HOME_NOVELS,
  ...MORE.map((title, index) => {
    const source = HOME_NOVELS[index % HOME_NOVELS.length];
    const prefix = hex(0xb2000 + index);
    return {
      ...source,
      id: `${prefix}000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      title,
      slug: `${prefix}-${title.replace(/\s+/g, "-")}`,
      totalViews: 520 - index * 30,
      totalAverageScore: index % 2 ? 3.5 : 0,
    };
  }),
];

/** A novel as GET /api/search/novels lists it. */
export const searchItem = (novel, index) => ({
  id: novel.id,
  title: novel.title,
  slug: novel.slug,
  summary: novel.summary,
  coverImageUrl: novel.coverImageUrl,
  status: index % 4 === 1 ? "Completed" : novel.status,
  genres: (novel.genresList ?? []).map((genre) => genre.name),
  chapterCount: (index * 7) % 60 + 1,
  totalAverageScore: novel.totalAverageScore,
  reviewCount: novel.reviewCount,
  totalViews: novel.totalViews,
  createdAt: "2026-09-01T10:00:00.0000000",
  lastUpdatedAt: "2026-11-01T10:00:00.0000000",
  author: novel.author,
});

const SEARCH_ITEMS = DISCOVER_NOVELS.map(searchItem);

const NAMES = [
  ["layla-noor", "ليلى نور"],
  ["nour_reader", "نور القارئة"],
  ["khaled99", "خالد"],
  ["sara.writes", "سارة الكاتبة"],
  ["mona_k", "Mona K. ✨"],
];
/** The fixture member's id (fixtures/user.json): signed in, her own rows say «أنت». */
export const MY_ID = "5b7e9c1a-3d2f-4e8a-9b6c-1a2b3c4d5e6f";

/** 25 members; the first five have the names above (the first is the signed-in member), the others «قارئ ظل N». */
export const PEOPLE = Array.from({ length: 25 }, (_, index) => {
  const [userName, displayName] = NAMES[index] ?? [`reader${index}`, `قارئ ظل ${index}`];
  return {
    id: index === 0 ? MY_ID : `c0ffee00-0000-4000-8000-${String(index).padStart(12, "0")}`,
    userName,
    displayName,
    profilePhoto: null,
    followersCount: 1200 - index * 40,
    followingCount: index,
    novelsCount: index % 3,
    isFollowing: index === 2 ? true : null,
  };
});

/** The all-time leaderboard (ten members); the week has none, as on the live site (2026-12-14). */
export const LEADERS = Array.from({ length: 10 }, (_, index) => ({
  userId: PEOPLE[index].id,
  userName: PEOPLE[index].userName,
  displayName: PEOPLE[index].displayName,
  profilePhoto: null,
  totalPointsGifted: 15000 - index * 1350,
  totalGiftsCount: 30 - index * 2,
  rank: index + 1,
}));

/** A novel's supporters: 24 of them. */
export const SUPPORTERS = Array.from({ length: 24 }, (_, index) => ({
  userId: PEOPLE[index].id,
  userName: PEOPLE[index].userName,
  displayName: PEOPLE[index].displayName,
  profilePhoto: null,
  totalPointsGifted: 2400 - index * 90,
  totalGiftsCount: 12 - Math.floor(index / 2),
  rank: index + 1,
}));

const RANGES = { Range_1_10: [1, 10], Range_10_20: [11, 20], Range_20_50: [21, 50], Range_50_Plus: [51, Infinity] };
const SORTED = {
  Newest: (items) => [...items].reverse(),
  MostPopular: (items) => [...items].sort((a, b) => b.totalViews - a.totalViews),
  HighestRated: (items) => [...items].sort((a, b) => b.totalAverageScore - a.totalAverageScore),
};

const number = (url, names, fallback) => {
  for (const name of names) {
    const value = Number(url.searchParams.get(name));
    if (value > 0) return value;
  }
  return fallback;
};

/** A page of a paged list, shaped like the API's. */
const page = (all, pageNumber, pageSize) => {
  const items = all.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);
  return {
    items,
    totalPages: Math.ceil(all.length / pageSize),
    totalItemsCount: all.length,
    itemsFrom: (pageNumber - 1) * pageSize + 1,
    itemsTo: (pageNumber - 1) * pageSize + items.length,
  };
};

const searchNovels = (url) => {
  const query = (url.searchParams.get("query") || "").trim();
  // A genre by its name or its slug (the genre page's «أحدث روايات …» sends the slug), as the API matches it.
  const genres = url.searchParams.getAll("genres").map((genre) => genre.toLowerCase());
  const status = url.searchParams.get("status");
  const ranges = url.searchParams.getAll("chapterRanges").map((range) => RANGES[range]).filter(Boolean);
  let items = SEARCH_ITEMS.filter(
    (item) =>
      (!query || item.title.includes(query)) &&
      (!genres.length || item.genres.some((genre) => genres.includes(genre.toLowerCase()))) &&
      (url.searchParams.get("withChapters") !== "true" || item.chapterCount > 0) &&
      (!status || item.status === status) &&
      (!ranges.length || ranges.some(([from, to]) => item.chapterCount >= from && item.chapterCount <= to))
  );
  // comedy is the empty genre (genreNovels): nothing in it to find either.
  if (genres.includes("comedy")) items = [];
  items = (SORTED[url.searchParams.get("sortBy")] ?? ((list) => list))(items);
  return page(items, number(url, ["pageNumber"], 1), number(url, ["pageSize"], 20));
};

const searchUsers = (url) => {
  const query = (url.searchParams.get("query") || "").trim().toLowerCase();
  const people = PEOPLE.filter(
    (person) => person.displayName.toLowerCase().includes(query) || person.userName.toLowerCase().includes(query)
  );
  return page(people, number(url, ["pageNumber"], 1), number(url, ["pageSize"], 20));
};

/** fantasy: the 45 novels; comedy: none (an empty genre); horror: a 404 from the API (as an unknown genre). */
const genreNovels = (slug, url) => {
  if (slug === "horror") return null;
  const completed = url.searchParams.get("IsCompleted");
  let items = slug === "comedy" ? [] : DISCOVER_NOVELS.map((novel, index) => ({ ...novel, status: index % 4 === 1 ? "Completed" : novel.status }));
  if (completed === "true") items = items.filter((novel) => novel.status === "Completed");
  if (completed === "false") items = items.filter((novel) => novel.status !== "Completed");
  if (url.searchParams.get("Sorting") === "newest") items = [...items].reverse();
  return page(items, number(url, ["PageNumber"], 1), number(url, ["PageSize"], 20));
};

/**
 * A fresh state for one test: the GETs made (`requests`), the writes made (`writes`, "METHOD /path {body}"), the lists
 * that fail (`fail`, `failNext`), the week's leaders (none), `leaders` / `supporters` in place of the defaults, and
 * `refuseFollow` (the API's Arabic refusal of a follow).
 */
export const discoverState = (overrides = {}) => ({
  requests: [],
  writes: [],
  fail: new Set(),
  failNext: new Set(),
  weekly: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Answers the discover pages' API calls for this test (register after preparePage). */
export const discoverApi = async (page, state = discoverState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    // Following and unfollowing from the search results: recorded, and answered as the API answers them.
    if ((request.method() === "POST" && path === "/api/User/follow") || (request.method() === "DELETE" && path === "/api/User/unfollow")) {
      state.writes.push(`${request.method()} ${path} ${request.postData() ?? ""}`);
      if (state.refuseFollow) return json(route, { message: "لا يمكنك متابعة هذا المستخدم." }, 400);
      return json(route, { success: true });
    }
    if (request.method() !== "GET") return route.fallback();
    const second = Number(url.searchParams.get("pageNumber") || url.searchParams.get("PageNumber")) > 1;
    const failing = (name) => state.fail.has(name) || (second && state.failNext.has(name));
    let m;
    let body;
    let name;
    // The genre page's shelves have names of their own (state.fail): «أحدث روايات …» (genreNewest, the search with
    // withChapters) and «… مكتملة على سرد» (genreComplete, the genre's complete novels: 28 asked for, 8 shown).
    if (path === "/api/search/novels") {
      [name, body] = [url.searchParams.get("withChapters") === "true" ? "genreNewest" : "searchNovels", searchNovels(url)];
    }
    else if (path === "/api/search/users") [name, body] = ["searchUsers", searchUsers(url)];
    else if ((m = path.match(/^\/api\/genre\/([^/]+)\/novels$/))) {
      [name, body] = [url.searchParams.get("PageSize") === "28" ? "genreComplete" : "genreNovels", genreNovels(m[1], url)];
    }
    else if ((m = path.match(/^\/api\/gift\/leaderboard\/(AllTime|Weekly)$/))) {
      const supporters = m[1] === "Weekly" ? state.weekly : (state.leaders ?? LEADERS);
      [name, body] = [`leaderboard${m[1]}`, { supporters, totalCount: supporters.length, lastUpdated: new Date(Date.now() - 3 * 3600e3).toISOString() }];
    } else if (path.match(/^\/api\/gift\/novel\/[^/]+\/top-supporters$/)) [name, body] = ["supporters", state.supporters ?? SUPPORTERS];
    // The public novel list, which a missing slug with an id prefix is looked up in (a renamed novel's old address, §5a).
    else if (path === "/api/novel") {
      const items = DISCOVER_NOVELS.map(({ id, slug, title }) => ({ id, slug, title }));
      [name, body] = ["novelList", { items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length }];
    }
    else if ((m = path.match(/^\/api\/rankings\/site-wide\/(Trending|NewArrivals)$/)) && state.fail.has(m[1])) {
      [name, body] = [m[1], null];
    } else return route.fallback();
    state.requests.push(`${path}${url.search}`);
    if (failing(name)) return json(route, {}, 503);
    if (body === null) return json(route, {}, 404);
    return json(route, body);
  });
  return state;
};
