import { BASE_URL } from "../constants/base-url.js";
import { COVER_SIZES } from "../ui/novel/cover-sizes.js";
import { coverSources } from "./cover-image.js";

// The novel page's first request, started before the page's code has arrived (Phase 1B; the home's version is
// src/early). Its LCP image is the cover, which can only be asked for once the novel is known, and the novel was asked
// for only after the page's chunk had downloaded and run. startNovelEarly asks the API as soon as the route is known and
// preloads the cover the moment the answer comes, while the chunk is still on its way; useNovelDetails takes the answer
// (takeEarly in early-fetch.js) instead of asking again. Everything here is a hint: when it fails, the page asks itself.
//
// It needs only `win` and `doc`, so index.html's early script (src/early/early.js) can call it too, which would start
// the request while the app's entry downloads (a follow-up: that script belongs to the home's phase).

const NOVEL_PAGE = /^\/novel\/([^/]+)\/?$/;
/** How long an answer waits for the page after it came (takeEarly drops it later; so does a timer here). */
export const EARLY_MAX_AGE_MS = 10_000;
// Paths under /novel/ that are other pages, not a novel's slug.
const NOT_A_SLUG = new Set(["create"]);

/** GET /api/novel/{slug}, exactly as useNovelDetails asks for it. */
export const novelUrl = (slug) => `${BASE_URL}/api/novel/${encodeURIComponent(slug)}`;

/** The slug of a novel page's path, decoded as React Router gives it, or null for any other path. */
export const novelSlugOf = (pathname) => {
  const match = NOVEL_PAGE.exec(String(pathname ?? ""));
  if (!match) return null;
  let slug;
  try {
    slug = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  return slug.trim() && !NOT_A_SLUG.has(slug) ? slug : null;
};

/** The hero cover's preload attributes ({ srcset, sizes } or { href }), the same files NovelCover asks for; or null. */
export const heroPreload = (novel) => {
  const sources = coverSources(novel?.coverImageUrl);
  if (!sources) return null;
  return sources.srcSet ? { srcset: sources.srcSet, sizes: COVER_SIZES.hero } : { href: sources.src };
};

/** A failed novel request as an Error with the HTTP status (404: no such slug, so the page tries the old-slug rule). */
export const novelError = (status) => {
  const error = new Error("Failed to fetch novel details");
  error.status = status;
  return error;
};

/** Adds <link rel="preload" as="image" fetchpriority="high"> for the hero cover; nothing without one. */
export const preloadHero = (doc, novel) => {
  const preload = heroPreload(novel);
  if (!preload || !doc?.head) return;
  const link = doc.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.setAttribute("fetchpriority", "high");
  if (preload.srcset) {
    link.setAttribute("imagesrcset", preload.srcset);
    link.setAttribute("imagesizes", preload.sizes);
  } else {
    link.href = preload.href;
  }
  doc.head.appendChild(link);
};

/**
 * While the page's code downloads the main thread is idle: let the browser load its Arabic number and date data then
 * (the first Intl formatter of a locale pays for it, about 50 ms at 4x CPU), rather than in the page's first render,
 * whose formatters (src/ui/format.js) are then quick to make.
 */
const warmIntl = (win) => {
  const later = typeof win.requestIdleCallback === "function" ? win.requestIdleCallback.bind(win) : (fn) => win.setTimeout(fn, 1);
  later(() => {
    try {
      new Intl.NumberFormat("ar", { numberingSystem: "latn", notation: "compact" }).format(1250);
      new Intl.DateTimeFormat("ar", { numberingSystem: "latn", day: "numeric", month: "long", year: "numeric" }).format(0);
    } catch {
      // Only a head start.
    }
  });
};

/**
 * On a novel page (the path in `win.location`), asks for the novel unless someone already did or `isCached(slug)` says
 * the app has it already (coming from its chapter or its supporters: the page shows the cached novel and asks nothing,
 * so an early answer would only be left over). Keeps the request in window.__sardEarly for useNovelDetails and, once
 * the answer is in, until when it may be handed over in window.__sardEarlyUntil (EARLY_MAX_AGE_MS later: takeEarly
 * drops it after that, and a timer here removes it if nobody took it), preloads its cover when the answer comes, and
 * warms up Intl meanwhile.
 */
export const startNovelEarly = ({ win, doc, isCached }) => {
  const slug = novelSlugOf(win?.location?.pathname);
  if (!slug || typeof win.fetch !== "function") return;
  if (isCached?.(slug)) return;
  const url = novelUrl(slug);
  const early = win.__sardEarly || (win.__sardEarly = {});
  if (early[url]) return;
  const until = win.__sardEarlyUntil || (win.__sardEarlyUntil = {});
  delete until[url];
  const request = win.fetch(url).then((response) => {
    if (!response.ok) throw novelError(response.status);
    return response.json();
  });
  early[url] = request;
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
  request.then((novel) => preloadHero(doc, novel)).catch(() => {
    // The page asks again and shows its own error (or the renamed novel).
  });
  if (typeof win.setTimeout === "function") warmIntl(win);
};
