import { TOKEN_KEY } from "../constants/token-key.js";
import { guestHome, NEW_ARRIVALS_COUNT, TRENDING_PAGE_SIZE } from "../pages/home/home-composition.js";
import { COVER_SIZES } from "../ui/novel/cover-sizes.js";
import { coverSources } from "../utils/cover-image.js";
import { rankingsUrl } from "../utils/early-fetch.js";

// What index.html does before the app's code has arrived (vite.config.js bundles src/early/entry.js into an inline
// script, so these run as the HTML is read). Everything here is a hint: if any of it fails, the app does the same work
// itself a moment later.
//
// - Pages with the site's shell: fetch the shell's chunk (and what it imports) alongside the entry, instead of after
//   the entry has run (Phase 1A-b, L1). Not the chapter reader, which draws its own bars, nor a page on the bare
//   layout.
// - The home: fetch its own chunk (and what it imports), ask for the two lists its first screen is made from (the
//   trending ranking and the new arrivals; useGetRankings takes these answers, src/utils/early-fetch.js), and for a
//   guest preload the picks' first tall cover, the largest image on its first screen (LCP), as soon as both lists are
//   in. The page computes the same picks (home-composition.js: guestHome), so the preload is the cover it shows.

/** The home's two early requests, exactly as useGetRankings builds them. */
export const HOME_EARLY_URLS = [rankingsUrl("Trending", TRENDING_PAGE_SIZE, 1), rankingsUrl("NewArrivals", NEW_ARRIVALS_COUNT, 1)];

// The routes whose layout has no shell (src/utils/routes.jsx: "reader" and "bare"). early.test.js checks this list
// against routes.jsx, so a route that changes layout fails the unit tests until it is updated here.
const NO_SHELL = [/^\/novel\/[^/]+\/chapter\/[^/]+\/?$/, /^\/metwekpeida\/?$/, /^\/__ui\/?$/];

/** Whether a path's layout draws the site's shell (standard, sign-in, studio: AppRouter's SHELL_LAYOUTS). */
export const hasShell = (pathname) => !NO_SHELL.some((pattern) => pattern.test(pathname));

/** Whether the visitor is signed in (the auth cookie is there): her picks start with recommendations instead. */
export const signedIn = (cookie) => (`; ${cookie}`).indexOf(`; ${TOKEN_KEY}=`) !== -1;

/** The guest picks' first cover as preload attributes ({ srcset, sizes } or { href }), or null. */
export const picksLeadPreload = (trending, newArrivals, day) => {
  const lead = guestHome({ trending, newArrivals, day }).picks[0];
  const sources = coverSources(lead && lead.coverImageUrl);
  if (!sources) return null;
  return sources.srcSet ? { srcset: sources.srcSet, sizes: COVER_SIZES.picksLarge } : { href: sources.src };
};

const preloadModules = (doc, files) => {
  for (const file of files) {
    const link = doc.createElement("link");
    link.rel = "modulepreload";
    link.crossOrigin = "";
    link.href = file;
    doc.head.appendChild(link);
  }
};

const json = (fetch, url) =>
  fetch(url).then((response) => {
    if (!response.ok) throw new Error(`rankings ${response.status}`);
    return response.json();
  });

/** Runs the early work for the page being loaded. `shellChunks` and `homeChunks` come from the build (empty in dev). */
export const startEarly = ({ win, doc, shellChunks, homeChunks, day }) => {
  const { pathname } = win.location;
  if (hasShell(pathname)) preloadModules(doc, shellChunks);
  if (pathname !== "/") return;
  preloadModules(doc, homeChunks);
  if (typeof win.fetch !== "function") return;
  const [trendingUrl, newUrl] = HOME_EARLY_URLS;
  const trending = json(win.fetch.bind(win), trendingUrl);
  const newArrivals = json(win.fetch.bind(win), newUrl);
  trending.catch(() => {});
  newArrivals.catch(() => {});
  const early = win.__sardEarly || (win.__sardEarly = {});
  early[trendingUrl] = trending;
  early[newUrl] = newArrivals;
  if (signedIn(doc.cookie)) return;
  Promise.all([trending, newArrivals])
    .then(([t, n]) => {
      const preload = picksLeadPreload(t && t.items, n && n.items, day);
      if (!preload) return;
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
    })
    .catch(() => {
      // The page asks again and shows its own error.
    });
};
