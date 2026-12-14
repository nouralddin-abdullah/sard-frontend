import { BASE_URL } from "../constants/base-url.js";
import { TOKEN_KEY } from "../constants/token-key.js";

// The chapter reader's first requests, started before the reader's code has run (Phase 1C; the novel page's version
// is novel-early.js, 1B). The page's LCP is the chapter's first paragraph, and its text comes from two requests in a
// row: the novel by its slug (for its id), then the chapter by the novel's id. Started by index.html's early script
// (src/early/early.js) as the HTML is read, and again by the reader's route when the reader opens from another page;
// the reader's hooks take the answers (takeEarly in early-fetch.js) instead of asking again: useGetNovelBySlug,
// useGetChapterById and useGetNovelChapters. Each answer is kept for EARLY_MAX_AGE_MS after it comes, then dropped, so
// it never stands in for a later request. Everything here is a hint: when it fails, the page asks itself.
//
// It needs only `win` and `doc`, so the inline early script can run it (bundled for es2015, before the polyfills).

const CHAPTER_PAGE = /^\/novel\/([^/]+)\/chapter\/([^/]+)\/?$/;
/**
 * How long an answer waits for the page after it came (as the novel page's, novel-early.js). Kept at 10 s on purpose:
 * past it (only on the slowest connections) the reader asks again, and the API still counts one read per visitor and
 * day (ViewTrackingService.TryRecordUniqueView), so a late page costs a request, never a second read.
 */
export const EARLY_MAX_AGE_MS = 10000;

/** GET /api/novel/{slug}, exactly as the reader asks for it (useGetNovelBySlug). */
export const readerNovelUrl = (slug) => `${BASE_URL}/api/novel/${encodeURIComponent(slug)}`;
/** GET /api/novel/{id}/chapter/{chapterId}, exactly as useGetChapterById asks for it. */
export const chapterUrl = (novelId, chapterId) => `${BASE_URL}/api/novel/${novelId}/chapter/${chapterId}`;
/** GET /api/novel/{id}/chapter (the novel's chapters), exactly as useGetNovelChapters asks for it. */
export const chapterListUrl = (novelId) => `${BASE_URL}/api/novel/${novelId}/chapter`;

const decode = (part) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
};

// Chapter ids are GUIDs: an address with anything else is the not-found view, and nothing is asked for it early.
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The reader route's novel slug and chapter id, decoded as React Router gives them; null on any other path (and for a
 * chapter id that can't be one).
 */
export const chapterRouteOf = (pathname) => {
  const match = CHAPTER_PAGE.exec(String(pathname ?? ""));
  if (!match) return null;
  const slug = decode(match[1]);
  const chapterId = decode(match[2]);
  if (!slug || !slug.trim() || !chapterId || !GUID.test(chapterId)) return null;
  return { slug, chapterId };
};

/** The signed-in reader's token from the cookie (the reader's requests carry it: a draft, early access), or null. */
export const tokenOf = (cookie) => {
  for (const part of String(cookie ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === TOKEN_KEY) {
      const value = decode(part.slice(index + 1).trim());
      return value || null;
    }
  }
  return null;
};

/** A failed request as an Error with the HTTP status (404 or 400: no such novel or chapter). */
export const requestError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const getJson = (win, url, headers, message) =>
  win.fetch(url, { headers }).then((response) => {
    if (!response.ok) throw requestError(message, response.status);
    return response.json();
  });

/**
 * While the reader's code downloads the main thread is idle: let the browser load its Arabic number data then (the
 * first Intl formatter of a locale pays for it, about 50 ms at 4x CPU), not in the reader's first render (the comment
 * counts, src/ui/format.js), as the novel page does (novel-early.js).
 */
const warmIntl = (win) => {
  const later = typeof win.requestIdleCallback === "function" ? win.requestIdleCallback.bind(win) : (fn) => win.setTimeout(fn, 1);
  later(() => {
    try {
      new Intl.NumberFormat("ar", { numberingSystem: "latn" }).format(1250);
      new Intl.NumberFormat("ar", { numberingSystem: "latn", notation: "compact" }).format(1250);
    } catch {
      // Only a head start.
    }
  });
};

/**
 * Starts the reader's requests on a chapter's path (`win.location`): the novel (unless `novelOf(slug)` gives the cached
 * one), then the chapter (unless `chapterCached(novelId, chapterId)`) and the chapter list (unless
 * `listCached(novelId)`), each kept in window.__sardEarly for the page, with the time until which it may be handed over
 * in window.__sardEarlyUntil once the answer is in (a timer drops it then if nobody took it). A request already kept
 * (the early script's, when the route starts it again) is reused. Returns the novel request (for the tests), or null.
 */
export const startChapterEarly = ({ win, doc, novelOf, chapterCached, listCached }) => {
  const route = chapterRouteOf(win?.location?.pathname);
  if (!route || typeof win.fetch !== "function") return null;
  const token = tokenOf(doc?.cookie);
  const auth = token ? { Authorization: `Bearer ${token}` } : {};
  const early = win.__sardEarly || (win.__sardEarly = {});
  const until = win.__sardEarlyUntil || (win.__sardEarlyUntil = {});

  const keep = (url, request) => {
    early[url] = request;
    delete until[url];
    const answered = () => {
      if (early[url] !== request) return; // taken already
      until[url] = Date.now() + EARLY_MAX_AGE_MS;
      if (typeof win.setTimeout !== "function") return;
      win.setTimeout(() => {
        if (early[url] !== request) return;
        delete early[url];
        delete until[url];
      }, EARLY_MAX_AGE_MS + 1);
    };
    request.then(answered, answered);
    return request;
  };

  const cached = novelOf ? novelOf(route.slug) : undefined;
  let novel;
  if (cached && cached.id) novel = Promise.resolve(cached);
  else {
    const url = readerNovelUrl(route.slug);
    novel = early[url] || keep(url, getJson(win, url, auth, "Error loading novel"));
  }

  novel
    .then((answer) => {
      const id = answer && answer.id;
      if (!id) return;
      const chapter = chapterUrl(id, route.chapterId);
      if (!early[chapter] && !(chapterCached && chapterCached(id, route.chapterId))) {
        keep(chapter, getJson(win, chapter, { accept: "*/*", ...auth }, "Failed to load chapter"));
      }
      const list = chapterListUrl(id);
      if (!early[list] && !(listCached && listCached(id))) {
        keep(list, getJson(win, list, { accept: "*/*" }, "Failed to load chapters"));
      }
    })
    .catch(() => {
      // The page asks again and shows its own error (or the renamed novel).
    });
  if (typeof win.setTimeout === "function") warmIntl(win);
  return novel;
};
