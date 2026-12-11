# Root Home and About routing design

**Date:** 2026-12-11  
**Status:** Approved for implementation  
**Branch:** `refactor/root-home-routing`

## Decision

Make the domain root the public reading and discovery homepage for everyone:

| URL | Required response | Content |
| --- | --- | --- |
| `/` | `200 OK` | The current Home page for guests and signed-in users |
| `/home` and `/home/` | One server-side `301` directly to `/` | No separate page |
| `/about` | `200 OK` | The current Landing page for guests and signed-in users |
| `/about/` | One server-side `301` directly to `/about` | No duplicate page |

This removes the Landing page as a required step and avoids a redirect on new root visits. `/home` remains only as a compatibility URL for existing bookmarks, external links, and old search results.

There is no assumption that the root path receives a special ranking bonus. The choice is based on direct access to reading, conventional site architecture, and consistent canonical signals.

## Non-goals and invariants

- Do not change visible copy, imagery, styling, section order, or functionality within Home or Landing.
- Do not change novel, chapter, reader, profile, legal, contest, or Android page routes.
- Do not add analytics, dependencies, or a new personalization system.
- Do not make `/about` redirect signed-in users; it must remain directly accessible.
- Do not use a React redirect as the primary migration mechanism.
- Do not emit redirect chains or serve different page identities to users and crawlers.

## React routing and navigation

- Route `/` directly to the existing Home component.
- Route `/about` directly to the existing Landing component.
- Keep a client-side `/home` and `/home/` fallback that replaces the history entry with `/`; the server-side redirect remains authoritative.
- Remove the signed-in redirect and its now-unused state/effect dependencies from Landing.
- Home uses `PageMeta` with `HOME_TITLE`, `HOME_DESCRIPTION`, path `/`, and the existing root `WebSite` JSON-LD.
- About uses `PageMeta` with `SITE_TITLE`, `LANDING_DESCRIPTION`, and path `/about`; it does not emit the homepage `WebSite` JSON-LD.
- Logo, «الرئيسية», Home calls to action, breadcrumbs, and other internal Home links target `/` directly for every authentication state.
- Registration already navigates to `/`; after this routing change it reaches Home directly without a second navigation.
- Mobile active-state logic treats only `/` as Home. `/about` is informational, not a second Home.
- Keep `/home` redirect behavior compatible with back/forward navigation and stale client-side navigation state.

## Redirect architecture

Apply the permanent redirects before crawler detection and before cached crawler rendering so every user agent receives the same response:

- `/home` and `/home/`: `301`, `Location: https://www.sardnovels.com/`.
- `/about/`: `301`, `Location: https://www.sardnovels.com/about`.
- Preserve the query string when redirecting so campaign and diagnostic parameters are not lost.
- Never redirect `/` to another URL.
- Add equivalent Cloudflare Pages redirect rules as a fallback for requests not passing through the Worker.
- Keep the permanent compatibility redirect indefinitely where practical, and for at least one year.

## SEO Worker and metadata

- The Worker renders Home for crawlers at `/` and Landing at `/about`.
- `/` emits the Home title, description, self-canonical root URL, matching Open Graph/Twitter fields, and existing root `WebSite` JSON-LD and SearchAction.
- `/about` emits the Landing title and description, a self-canonical `/about` URL, and matching Open Graph/Twitter fields. It does not claim to be the root homepage.
- `/home` emits no HTML, canonical, robots, Open Graph, Twitter, or JSON-LD document; it is only a redirect.
- Update Worker navigation, breadcrumbs, and Landing body links to target `/` rather than `/home`.
- Add Worker route coverage for `/about` and `/about/`; without it, the new crawler renderer would not run.
- Preserve all unrelated Worker behavior and route coverage.

## Sitemap

- Include `/` exactly once as the discovery homepage.
- Include `/about` exactly once as the informational page.
- Remove `/home`, `/home/`, and `/about/` from the Sitemap.
- Every emitted URL must be an absolute canonical URL that returns `200`.
- Do not rely on Sitemap `priority` or `changefreq` to choose the canonical homepage.

## Crawler parity and caching

The Worker and React app must agree that `/` is Home and `/about` is Landing. Dynamic rendering must not leave Googlebot with the old Landing at `/` while visitors receive Home.

Worker crawler HTML and Sitemap responses may remain cached for up to one hour. Deployment verification must use a unique `nocache` query parameter or an explicit cache purge for `/`, `/home`, `/about`, and the Sitemap.

## Errors and edge cases

- Invalid authentication state must never change the route contract or create a loop.
- A signed-in visitor can open `/about` and remain there.
- Direct, refreshed, and client-side visits to `/home` end at `/` with one server redirect at most.
- Existing query parameters survive redirects; fragments are client-only and are not expected in HTTP requests.
- HTTP/non-www normalization, where configured at Cloudflare, must not introduce avoidable additional application redirects.
- API failures retain the existing partial-rendering behavior; routing does not alter data fetching or error UI.

## Acceptance tests

### Browser and routing

- Guests and signed-in users receive Home at `/` without authentication redirects.
- `/about` renders Landing unchanged for both authentication states.
- `/home` and `/home/` reach `/` without loops; client-side navigation uses history replacement.
- Logo, «الرئيسية», Landing calls to action, registration return, chapter-reader brand link, and other changed internal links go directly to `/`.
- Mobile active state is correct at `/` and `/about`.
- Existing Android banner tests still pass at `/` and `/about` where applicable.

### Redirect and crawler matrix

Test guests, signed-in requests, Googlebot, and a link-preview user agent against `/`, `/home`, `/home/`, `/about`, and `/about/`:

- Exact status and `Location` headers.
- No more than one application redirect.
- No authentication-dependent crawler response.
- Query preservation on redirects.
- No `/about` signed-in redirect.

### Metadata and Sitemap

- `/` and `/about` each have exactly one correct title, description, canonical, `og:url`, Twitter title/description, and expected JSON-LD.
- Root `WebSite` JSON-LD keeps `https://www.sardnovels.com/` as its URL and root identifier.
- Sitemap contains `/` and `/about` once each and no redirected Home/About URL.
- No emitted internal link targets `/home`.

### Quality and release verification

- Run focused Playwright routing tests at mobile and desktop widths, Worker `node:test` tests, all affected existing suites, changed-file ESLint, and the production build.
- Visually compare `/` with the previous Home and `/about` with the previous Landing at 390 and 1440 pixels; only the Android production banner and shared runtime state may explain expected differences.
- Deploy Pages and the separately deployed Worker as one coordinated release, then verify the live bundle and crawler responses.
- After release, inspect `/`, `/home`, and `/about` in Search Console, resubmit the Sitemap, and monitor indexing and crawl errors. Do not promise unchanged rankings or immediate signal consolidation.

## SEO risk accepted

`/home` moving to `/` is a URL migration, `/` changes its main content from Landing to Home, and `/about` is a new URL for the old Landing. Unchanged visual content order does not eliminate search-engine reevaluation or temporary fluctuation. The consistent server redirects, canonicals, internal links, Sitemap, and crawler parity reduce ambiguity but do not guarantee rankings or traffic.
