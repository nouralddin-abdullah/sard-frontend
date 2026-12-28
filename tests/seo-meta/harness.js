/* global Buffer */
import { readFileSync } from "node:fs";

// Shared by tests/seo-meta.build.spec.js: the routes it loads, the fixed API answers it serves for them, the guard
// that keeps every request away from production, and what it records of each page's head.

export const API_HOST = "api-sareed.runasp.net";

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

const GENRES = fixture("genres");
const NOVELS = fixture("novels");
const NOVEL = fixture("novel");
const CHAPTERS = fixture("chapters");
const CHAPTER = fixture("chapter");
const USER = fixture("user");
const USER_WORKS = fixture("user-works");
const WIKI_SECTIONS = fixture("wiki-sections");
const WIKI_ENTITIES = fixture("wiki-entities");
const WIKI_ENTITY = fixture("wiki-entity");
const WIKI_ENTITY_THIN = fixture("wiki-entity-thin");
const COMPETITIONS = fixture("competitions");
const COMPETITION = fixture("competition-im-special");
const GIFT_LEADERBOARD = fixture("gift-leaderboard");
const REVIEWS = fixture("reviews");

// A published novel whose wiki is still empty (no sections, no entries): its wiki page is noindex, follow.
const EMPTY_WIKI_NOVEL = NOVELS.find((novel) => novel.id === "a7c3e9d1-2f4b-4c6d-8e0a-1b3c5d7e9f02");

// The genre page claims more pages than the fixture has novels, so page 2 is a real page with its own title.
const GENRE_TOTAL_PAGES = 3;

// The representative URL of each indexable page type (docs/design/page-inventory.md, Phase 0B), plus the sign-in pages,
// search and a not-found path, whose noindex / default tags must not change either. Keys are the names in golden.json.
export const ROUTES = [
  { name: "home", path: "/" },
  { name: "about", path: "/about" },
  { name: "leaderboard", path: "/leaderboard" },
  { name: "privacy", path: "/privacy" },
  { name: "terms", path: "/terms" },
  { name: "guidelines", path: "/guidelines" },
  { name: "android", path: "/android" },
  { name: "delete-account", path: "/delete-account" },
  { name: "help", path: "/help" },
  { name: "help-article", path: "/help/article/recharge-points" },
  { name: "genre", path: "/genre/fantasy" },
  { name: "genre-page-2", path: "/genre/fantasy?page=2" },
  { name: "completed", path: "/completed" },
  { name: "novel", path: `/novel/${encodeURIComponent(NOVEL.slug)}` },
  { name: "chapter", path: `/novel/${encodeURIComponent(NOVEL.slug)}/chapter/${CHAPTER.id}` },
  // The novel's old leaderboard address: it opens the supporters page (Phase 6B keeps the redirect), whose tags these are.
  { name: "novel-leaderboard", path: `/novel/${encodeURIComponent(NOVEL.slug)}/leaderboard` },
  { name: "wiki", path: `/novel/${NOVEL.id}/wikipedia` },
  { name: "wiki-empty", path: `/novel/${EMPTY_WIKI_NOVEL.id}/wikipedia` },
  { name: "wiki-entry", path: `/novel/${NOVEL.id}/wikipedia/${WIKI_ENTITY.id}` },
  { name: "wiki-entry-thin", path: `/novel/${NOVEL.id}/wikipedia/${WIKI_ENTITY_THIN.id}` },
  { name: "profile", path: `/profile/${USER.userName}` },
  { name: "authorsbenefits", path: "/authorsbenefits" },
  { name: "earnings", path: "/earnings" },
  { name: "metwekpeida", path: "/metwekpeida" },
  { name: "contest-im-special", path: "/contests/im-special" },
  { name: "contest-judging-criteria", path: "/contests/judging-criteria" },
  { name: "contest-winning-rules", path: "/contests/winning-rules" },
  { name: "contest-important-notes", path: "/contests/important-notes" },
  { name: "login", path: "/login" },
  { name: "register", path: "/register" },
  { name: "search", path: "/search" },
  { name: "not-found", path: "/this-page-does-not-exist" },
];

/** A page of a paged list, shaped like the API's (items, totalPages, totalItemsCount, itemsFrom, itemsTo). */
const paged = (items, pageNumber = 1, pageSize = 20, totalPages = 1, totalItemsCount = items.length) => ({
  items,
  totalPages,
  totalItemsCount,
  itemsFrom: (pageNumber - 1) * pageSize + 1,
  itemsTo: (pageNumber - 1) * pageSize + items.length,
});

const queryNumber = (url, names, fallback) => {
  for (const name of names) {
    const value = Number(url.searchParams.get(name));
    if (value > 0) return value;
  }
  return fallback;
};

/** A novel as GET /api/search/novels lists it (genre names, chapter count and dates instead of genresList). */
const searchItem = (novel) => ({
  id: novel.id,
  title: novel.title,
  slug: novel.slug,
  summary: novel.summary,
  coverImageUrl: novel.coverImageUrl,
  status: novel.status,
  genres: novel.genresList.map((genre) => genre.name),
  chapterCount: novel.id === NOVEL.id ? NOVEL.chapterCount : 1,
  totalAverageScore: novel.totalAverageScore,
  reviewCount: novel.reviewCount,
  totalViews: novel.totalViews,
  createdAt: novel.id === NOVEL.id ? NOVEL.createdAt : "2026-09-01T10:00:00.0000000",
  lastUpdatedAt: novel.id === NOVEL.id ? NOVEL.lastUpdatedAt : "2026-11-01T10:00:00.0000000",
  author: novel.author,
});

const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// [method, path pattern, answer]. The answer gets the match and the URL and returns the JSON body (status 200), or
// { status, body }. A request that matches nothing is unmocked: the spec fails and lists it.
const API_ROUTES = [
  ["GET", /^\/api\/genre$/, () => GENRES],
  // What the app config says of the badges (the profile asks): there are none.
  ["GET", /^\/api\/app\/config$/, () => ({ badges: { enabled: false } })],
  ["GET", /^\/api\/competition$/, () => COMPETITIONS],
  ["GET", /^\/api\/competition\/([^/]+)$/, ([, slug]) => (slug === COMPETITION.slug ? COMPETITION : { status: 404, body: {} })],
  // The contest's entries (it has none, as on the live site).
  ["GET", /^\/api\/competition\/([^/]+)\/novels$/, (_, url) => paged([], 1, queryNumber(url, ["pageSize", "PageSize"], 20), 0, 0)],
  ["GET", /^\/api\/rankings\/site-wide\/(Trending|NewArrivals|AllTime)$/, (_, url) => {
    const size = queryNumber(url, ["PageSize", "pageSize"], 20);
    return paged(NOVELS.slice(0, size), 1, size);
  }],
  ["GET", /^\/api\/rankings\/([a-z-]+)\/([a-z_]+)$/, ([, genre], url) => {
    const size = queryNumber(url, ["PageSize", "pageSize"], 10);
    return paged(NOVELS.filter((novel) => novel.genresList.some((g) => g.slug === genre)).slice(0, size), 1, size);
  }],
  ["GET", /^\/api\/genre\/([^/]+)\/novels$/, ([, slug], url) => {
    if (!GENRES.some((genre) => genre.slug === slug)) return { status: 404, body: {} };
    const pageNumber = queryNumber(url, ["PageNumber", "pageNumber"], 1);
    const size = queryNumber(url, ["PageSize", "pageSize"], 20);
    // IsCompleted=true: the novels marked complete only (the genre page's «… مكتملة على سرد»), on one page.
    const completed = url.searchParams.get("IsCompleted");
    const items = NOVELS.filter((novel) => novel.genresList.some((g) => g.slug === slug));
    if (completed !== null) {
      const status = items.filter((novel) => (novel.status === "Completed") === (completed === "true"));
      return paged(status, 1, size, 1, status.length);
    }
    if (pageNumber > GENRE_TOTAL_PAGES) return paged([], pageNumber, size, GENRE_TOTAL_PAGES, size * 2 + items.length);
    return paged(items, pageNumber, size, GENRE_TOTAL_PAGES, size * 2 + items.length);
  }],
  ["GET", /^\/api\/search\/novels$/, (_, url) => {
    const size = queryNumber(url, ["pageSize", "PageSize"], 20);
    // genres: by name or slug (the genre page's «أحدث روايات …» sends the slug); sortBy=Newest: by creation, newest first.
    const genres = url.searchParams.getAll("genres").map((genre) => genre.toLowerCase());
    let items = NOVELS.filter(
      (novel) => !genres.length || novel.genresList.some((g) => genres.includes(g.slug) || genres.includes(g.name.toLowerCase()))
    ).map(searchItem);
    if (url.searchParams.get("status")) items = items.filter((novel) => novel.status === url.searchParams.get("status"));
    if (url.searchParams.get("sortBy") === "Newest") items = items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return paged(items, 1, size);
  }],
  ["GET", /^\/api\/gift\/leaderboard\/(AllTime|Weekly|Monthly)$/, () => GIFT_LEADERBOARD],
  ["GET", /^\/api\/gift\/novel\/([^/]+)$/, () => paged([], 1, 4, 0, 0)],
  // The novel page's «داعمو الكاتب» (Phase 1B): the leaderboard's supporters, as GET /api/gift/novel/{id}/top-supporters lists them.
  ["GET", /^\/api\/gift\/novel\/([^/]+)\/top-supporters$/, () => GIFT_LEADERBOARD.supporters],
  ["GET", /^\/api\/novel\/([^/]+)$/, ([, slug]) => (slug === NOVEL.slug ? NOVEL : { status: 404, body: {} })],
  ["GET", /^\/api\/novel\/([^/]+)\/chapter$/, ([, id]) => (id === NOVEL.id ? CHAPTERS : { status: 404, body: {} })],
  ["GET", /^\/api\/novel\/([^/]+)\/recommendations$/, ([, id], url) =>
    NOVELS.filter((novel) => novel.id !== id)
      .slice(0, queryNumber(url, ["count"], 10))
      .map((novel, i) => ({
        id: novel.id,
        title: novel.title,
        slug: novel.slug,
        coverImageUrl: novel.coverImageUrl,
        summary: novel.summary,
        status: novel.status,
        totalViews: novel.totalViews,
        chapterCount: 1,
        similarityScore: Number((5.8 - i * 0.7).toFixed(4)),
      }))],
  ["GET", /^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/, ([, id, chapterId]) =>
    id === NOVEL.id && same(chapterId, CHAPTER.id) ? CHAPTER : { status: 404, body: {} }],
  ["GET", /^\/api\/novels\/([^/]+)\/entities\/sections$/, ([, id]) =>
    id === NOVEL.id ? WIKI_SECTIONS : id === EMPTY_WIKI_NOVEL.id ? { sections: [], isOwner: false } : { status: 404, body: {} }],
  ["GET", /^\/api\/novels\/([^/]+)\/entities$/, ([, id], url) => {
    if (id === EMPTY_WIKI_NOVEL.id) return paged([], 1, queryNumber(url, ["pageSize", "PageSize"], 50), 0, 0);
    if (id !== NOVEL.id) return { status: 404, body: {} };
    const section = url.searchParams.get("section") || url.searchParams.get("Section");
    const items = WIKI_ENTITIES.items.filter((entry) => !section || entry.section === section);
    return paged(items, 1, queryNumber(url, ["pageSize", "PageSize"], 50));
  }],
  ["GET", /^\/api\/novels\/([^/]+)\/entities\/([^/]+)$/, ([, id, entityId]) => {
    const entity = [WIKI_ENTITY, WIKI_ENTITY_THIN].find((e) => e.id === entityId);
    return id === NOVEL.id && entity ? entity : { status: 404, body: {} };
  }],
  ["GET", /^\/api\/User\/([^/]+)$/, ([, name]) => (same(name, USER.userName) ? USER : { status: 404, body: {} })],
  ["GET", /^\/api\/myworks\/user\/([^/]+)$/, ([, id]) => (id === USER.id ? USER_WORKS : paged([], 1, 12, 0, 0))],
  // The member's posts (the profile's first tab): none.
  ["GET", /^\/api\/posts\/user\/([^/]+)$/, (_, url) => paged([], 1, queryNumber(url, ["pageSize", "PageSize"], 10), 0, 0)],
  // The novel's reviews: GET /api/{novelId}?pageSize&pageNumber&sorting (useGetReviews).
  ["GET", /^\/api\/([0-9a-f-]{36})$/, ([, id]) => (id === NOVEL.id ? REVIEWS : { status: 404, body: {} })],
];

/** The fixture for an API request, or null when there is none. */
export const apiAnswer = (method, url) => {
  const path = decodeURIComponent(url.pathname);
  for (const [routeMethod, pattern, answer] of API_ROUTES) {
    if (routeMethod !== method) continue;
    const match = path.match(pattern);
    if (!match) continue;
    const result = answer(match, url);
    return result && typeof result === "object" && "status" in result && "body" in result ? result : { status: 200, body: result };
  }
  return null;
};

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

/**
 * Serves every request the page makes that is not for the app itself: API calls from the fixtures (an API call without
 * one gets a 501 and is listed in `unmocked`), images as a 1x1 PNG, and anything else is aborted and listed in `blocked`.
 * Nothing leaves the machine.
 */
export const guardNetwork = async (page, baseURL) => {
  const log = { unmocked: [], blocked: [] };
  const appOrigin = new URL(baseURL).origin;
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === appOrigin) return route.continue();
    const label = `${request.method()} ${url.host}${url.pathname}${url.search}`;
    const unmocked = () => {
      log.unmocked.push(label);
      return route.fulfill({ status: 501, contentType: "application/json", body: '{"error":"seo-meta: no fixture"}' });
    };
    if (url.host === API_HOST) {
      const answer = apiAnswer(request.method(), url);
      if (!answer) return unmocked();
      return route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body) });
    }
    if (request.resourceType() === "image") return route.fulfill({ status: 200, contentType: "image/png", body: PIXEL });
    // A data request to any other host (an API moved elsewhere) fails like an unmocked API call.
    if (["fetch", "xhr", "eventsource", "websocket"].includes(request.resourceType())) return unmocked();
    log.blocked.push(label);
    return route.abort("blockedbyclient");
  });
  return log;
};

/**
 * What a crawler reads in the page's head, as react-helmet-async left it: title, description, canonical, robots, every
 * og:* and twitter:* tag, the JSON-LD blocks (parsed), the other tags Helmet manages (data-rh: keywords, author,
 * article:*, ...), <html lang/dir>, and the h1 texts (the page's own, and the old logo's apart). A tag that appears once
 * is a string, a repeated one an array of its values (a duplicate is a change), a missing one null.
 */
export const readHead = (page) =>
  page.evaluate(() => {
    const normalize = (text) => (text ?? "").replace(/\s+/g, " ").trim();
    const collapse = (values) => (values.length === 0 ? null : values.length === 1 ? values[0] : values);
    const add = (map, key, value) => {
      (map[key] ??= []).push(value);
    };
    const collapseAll = (map) => Object.fromEntries(Object.entries(map).map(([key, values]) => [key, collapse(values)]));

    const og = {};
    const twitter = {};
    const description = [];
    const robots = [];
    const otherHelmetTags = {};
    for (const el of document.querySelectorAll("meta")) {
      const key = el.getAttribute("property") || el.getAttribute("name");
      if (!key) continue;
      const value = el.getAttribute("content");
      if (key.startsWith("og:")) add(og, key, value);
      else if (key.startsWith("twitter:")) add(twitter, key, value);
      else if (key === "description") description.push(value);
      else if (key === "robots") robots.push(value);
      else if (el.hasAttribute("data-rh")) add(otherHelmetTags, `meta ${key}`, value);
    }
    const canonical = [];
    for (const el of document.querySelectorAll("link[rel]")) {
      const rel = el.getAttribute("rel");
      if (rel === "canonical") canonical.push(el.getAttribute("href"));
      // Resource hints (a font preload, a preconnect) are about speed, not what search engines read: not compared.
      else if (/^(preload|modulepreload|prefetch|preconnect|dns-prefetch)$/i.test(rel)) continue;
      else if (el.hasAttribute("data-rh")) add(otherHelmetTags, `link ${rel}`, el.getAttribute("href"));
    }
    const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) => {
      try {
        return JSON.parse(el.textContent);
      } catch {
        return { unparseable: el.textContent };
      }
    });
    // Before the redesign the site logo «سَرْد» is an h1 inside the link to the home page (the header, the sign-in
    // pages, /authorsbenefits, /earnings). It is not the page's heading, so it is kept apart from the page's h1s.
    const h1s = [...document.querySelectorAll("h1")];
    const isLogo = (el) => {
      const link = el.closest("a[href]");
      return Boolean(link) && new URL(link.href, location.href).pathname === "/";
    };
    return {
      title: document.title,
      description: collapse(description),
      canonical: collapse(canonical),
      robots: collapse(robots),
      og: collapseAll(og),
      twitter: collapseAll(twitter),
      jsonLd,
      otherHelmetTags: collapseAll(otherHelmetTags),
      html: { lang: document.documentElement.getAttribute("lang"), dir: document.documentElement.getAttribute("dir") },
      h1: {
        page: h1s.filter((el) => !isLogo(el)).map((el) => normalize(el.textContent)),
        logo: h1s.filter(isLogo).map((el) => normalize(el.textContent)),
      },
    };
  });

/** The same value with every object's keys sorted (arrays keep their order), so golden.json diffs stay stable. */
export const sortKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }
  return value;
};

/**
 * Waits until the page's head has settled: the network is idle and readHead returns the same value for `quietMs` in a
 * row (react-helmet-async applies tags asynchronously, and a page's tags change again when its data arrives).
 */
export const settledHead = async (page, { quietMs = 1500, timeoutMs = 20000, intervalMs = 250 } = {}) => {
  await page.waitForLoadState("networkidle", { timeout: timeoutMs }).catch(() => {});
  const deadline = Date.now() + timeoutMs;
  let last = JSON.stringify(sortKeys(await readHead(page)));
  let stableSince = Date.now();
  while (Date.now() < deadline) {
    await page.waitForTimeout(intervalMs);
    const next = JSON.stringify(sortKeys(await readHead(page)));
    if (next !== last) {
      last = next;
      stableSince = Date.now();
    } else if (Date.now() - stableSince >= quietMs) {
      return JSON.parse(last);
    }
  }
  throw new Error(`The page's head did not settle within ${timeoutMs} ms; last value:\n${last}`);
};

const show = (value) => (value === undefined ? "(missing)" : JSON.stringify(value));

/** Field-by-field differences between two values, as "path: expected -> actual" lines. */
export const diffLines = (expected, actual, path = "") => {
  if (JSON.stringify(sortKeys(expected)) === JSON.stringify(sortKeys(actual))) return [];
  const bothObjects =
    expected && actual && typeof expected === "object" && typeof actual === "object" &&
    Array.isArray(expected) === Array.isArray(actual);
  if (!bothObjects) return [`${path || "(value)"}:\n      golden: ${show(expected)}\n      now:    ${show(actual)}`];
  const keys = Array.isArray(expected)
    ? [...Array(Math.max(expected.length, actual.length)).keys()]
    : [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();
  return keys.flatMap((key) => diffLines(expected[key], actual[key], Array.isArray(expected) ? `${path}[${key}]` : path ? `${path}.${key}` : key));
};
