# SEO follow-ups for the web app (`src/`), for the redesign phases

The crawler-facing fixes of 2026-12-13 changed only the SEO worker, `public/_headers`, `public/_redirects` and these
docs (`indexing-decisions.md`, `cloudflare-settings.md`, `worker-and-routes.md`). What follows needs `src/` (or the
build) and belongs to the redesign. Each item says where, what, and how to check it. Rule of thumb from
`worker-and-routes.md`: where the worker renders a page, the app's tags must have the same values, and the values
should come from one shared helper in `src/utils/seo.js` (as `genrePageTitle` and `profileTitle` already do).

## 1. Soft 404s

Crawlers on the worker's routes now get a real 404 for a novel, chapter, member, genre or wiki that doesn't exist
(including malformed slugs and chapter ids). Everything else is the app: an unknown path answers 200 with the shell,
and only the app's `noindex` keeps it out of the index.

### 1a. `noindex` on every not-found and error view (small, do first)

| View | File | Today | Change |
| --- | --- | --- | --- |
| "الرواية غير موجودة" | `src/components/common/NotFoundPage.jsx` (used by `src/pages/novel/page.jsx`) | no robots tag: inherits `index, follow` from `index.html` | render `<PageMeta title="…" robots="noindex" />` inside `NotFoundPage`, so every user of it is covered |
| Chapter that fails to load | `src/pages/novel/chapter-reader.jsx` (the `chapterError \|\| novelError` branch) | Helmet still emits «الفصل - رواية \| سرد» and a canonical built from the URL | on error: `robots noindex`, no canonical |
| Wiki of an unknown, draft or deleted novel | `src/pages/novel/wikipedia.jsx` | canonical set, robots only from the entries | on error or unknown novel: `noindex`, no canonical |
| Pages now `noindex` by header | `/leaderboard`, `/help`, `/help/article/:id`, `/contests/*`, `/metwekpeida` | `PageMeta` without robots (indexable once JavaScript runs) | add `robots="noindex, follow"` so the header and the rendered page agree (Google takes the stricter one, so this is consistency, not a fix) |
| Sign-in and account pages | `/login`, `/register`, `/forgot-password`, `/change-password`, `/auth/*`, `/settings`, `/notifications`, `/dashboard/*`, `/novel/create`, `/novel/:slug/leaderboard`, `/novel/:id/wikipedia/:entityId/edit` | no tags at all (default title, `index, follow`) | `PageMeta` with an Arabic title and `robots="noindex"` |

Already right: the global not-found page, genre not found, wiki entry error, help article not found, unknown profiles.

### 1b. A real 404 status for unknown paths (needs the build)

Pages serves `index.html` with 200 for any path it has no file for, because the project has no `404.html` (Pages then
assumes a single-page app). This plan was tried with `wrangler pages dev` (wrangler 4.173.1) on the built `dist/`:

1. In the build (after `vite build`): copy `dist/index.html` to `dist/404.html` and to `dist/app-shell.html`.
2. In `public/_redirects`, one rewrite per app route to the shell, after the 301s:
   `/novel/* /app-shell 200`, `/genre/* /app-shell 200`, `/profile/* /app-shell 200`, `/login /app-shell 200`,
   `/help/article/* /app-shell 200`, ... (every route in `src/utils/routes.jsx`; `/` is `index.html` itself).
3. In `public/_headers`: `/app-shell*` gets `X-Robots-Tag: noindex` (the shell must not be a page of its own).

Result in the test: known routes answer 200 with the shell, an unknown path answers **404 with the same shell**, so
people still see the app's own not-found page and crawlers get the status. Rewriting to `/index.html` does not work
(Pages turns it into a 308 to `/` or a 404), hence the copy under another name. Limits: Pages allows 100 dynamic
redirect rules (about 35 are needed). Risk: a route missing from the list becomes a 404 for everyone, so extend
`cloudflare-worker/tests/pages-headers-and-redirects.mjs` (it already reads every route in `routes.jsx`) to require a
rewrite for each, and run the crawl compare plus a browser pass over every route before shipping. Unknown sub-paths
under a wildcard route (`/novel/x/foo`) stay 200 for people; crawlers on `/novel/*` get the worker's answer.

The longer-term fix is server rendering (the SSR plan in the `sard` skill's roadmap).

## 2. Titles, descriptions and structured data that differ between the app and the crawler HTML

Google gets the worker's HTML on the worker's routes but may also render the app (and people share what the app
shows). Align the app to the worker unless noted; move each value into `src/utils/seo.js` and import it in both.

| Page | App (`src/`) | Worker (crawlers) | Align to |
| --- | --- | --- | --- |
| Novel `/novel/:slug` title | «{title} - سرد \| منصة الروايات العربية» (`src/pages/novel/page.jsx`) | «{title} - سرد» | one helper, e.g. `novelTitle(novel)`; consider «رواية {title} - {author} \| سرد» (problem 10 in `worker-and-routes.md`) |
| Novel description | `summary.substring(0, 160) + "..."` | `truncate(summary, 160)` (159 characters + «…», whitespace collapsed, HTML stripped) | `clip()` from `seo.js` in both |
| Novel canonical / og:url | `https://www.sardnovels.com/novel/${novelSlug}`: the URL's own parameter, not encoded, as typed | the API's slug, `encodeURIComponent`-ed | the API's slug, encoded |
| Novel JSON-LD | `Book` with `genre` as one joined string, `numberOfPages`, `aggregateRating` from `overallRating` with `reviewCount`, author URL not encoded, no `BreadcrumbList` | `Book` with `genre` as a list, `dateModified`, `aggregateRating` from `totalAverageScore` with `ratingCount` (only once rated), `BreadcrumbList` (genre > novel) | the worker's |
| Novel keywords | `<meta name="keywords">` | none | drop it (ignored by Google) |
| Chapter JSON-LD | `Article` (`headline`, `image`) | `Chapter` (`position`, `isAccessibleForFree`, `isPartOf` Book) + `BreadcrumbList` | `Chapter` |
| Chapter description, og:description | «اقرأ {chapter} من رواية {novel} بقلم {author}. {content 120}...» and «اقرأ {chapter} من رواية {novel}» | the first 160 characters of the chapter text (locked: the novel's summary), same for og | one helper; problem 9 in `worker-and-routes.md` suggests title + novel + opening sentence |
| Chapter canonical | from the URL parameters (an upper-case id stays upper-case, the slug as typed) | the API's slug, lower-case id | the worker's |
| Wiki `/novel/:id/wikipedia` title | «موسوعة الرواية: {first three names} \| سرد» | «موسوعة رواية {novel} \| سرد» | the worker's (it names the novel) |
| Wiki description | «موسوعة الرواية على سرد: {names}.» | «موسوعة رواية {novel} على سرد: {names}. {first line}» | the worker's |
| Wiki JSON-LD | none | `CollectionPage` (`ItemList`) + `BreadcrumbList` | add |
| Wiki entry title | «{name} - موسوعة الرواية \| سرد» | «{name} - موسوعة رواية {novel} \| سرد» | the worker's |
| Wiki entry JSON-LD | none | `Article` + `BreadcrumbList` | add |
| Genre | Helmet: `twitter:card summary`, no `og:image`, no JSON-LD | `summary_large_image`, the default image, `CollectionPage` + `BreadcrumbList` | the worker's |
| Profile | `PageMeta`, no JSON-LD; description = bio or «{name} على سرد، …» | `ProfilePage` (`Person`) + `BreadcrumbList`; description for authors without a bio lists their novels | the worker's |
| Legal pages, `/android`, `/delete-account` | `PageMeta`, no JSON-LD | `BreadcrumbList` | add (titles and descriptions already shared) |
| Home `/`, Landing `/about` | same title, description and canonical; home `WebSite` in both | same | nothing to do |

## 3. Pages to render for crawlers once their content can be shared

- **`/authorsbenefits`, `/earnings`** (indexable, worth it): their texts live only in the JSX. Move them into
  `src/content/authors-benefits-page.js` and `src/content/earnings-page.js` (plain data, like
  `src/content/android-beta-page.js`; `src/constants/payout-rules.js` already is), and their titles and descriptions into
  `src/utils/seo.js`. Then the worker gets a renderer for each and routes `www.sardnovels.com/authorsbenefits*` and
  `/earnings*`, and both go into the sitemap. While moving them, fix the meta description of `/authorsbenefits`: «انضم
  لأكثر من 400,000 كاتب عربي» is not true (the 2026-12-13 sitemap had 54 authors) and a description that overpromises
  is a reason for Google to rewrite or distrust it.
- **Help centre** (now noindex): once reviewed (only list articles that exist, drop the invented view counts and
  "helpful" numbers, check each article against the product), move the article list (id, title, category, file) into
  `src/content/help-articles.js`. The worker can then render `/help` and `/help/article/:id` from `src/docs/*.md` with a
  build step like `cloudflare-worker/build-legal-pages.mjs`, `public/_headers` loses its `/help*` block, and the
  articles go into the sitemap.
- **`/leaderboard`** (now noindex): reconsider if it becomes a page with real content (many supporters, authors'
  rankings).

## 4. Keep

- `/explore` has a 301 to `/search` in `public/_redirects`. Don't add an `/explore` route without removing it (the
  worker tests fail if you do).
- `/search` stays the catalogue page that `/explore` points to and the `SearchAction` target.
- The worker imports `src/locale/ar/translation.json` (`deleteAccount.*`) for `/delete-account`: keep those keys, or
  change the worker with them.
