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

**Done for the chapter reader in Phase 1C:** a chapter that doesn't exist, an id that can't be a chapter's and a chapter
that fails to load show one h1 and say `noindex`, with no canonical (`src/pages/novel/reader/ReaderStates.jsx`).

**Done for the help centre in Phase 6A:** `/help` and `/help/article/:id` say `noindex, follow` (the SEO meta golden was
updated on purpose for these two routes); the leaderboard did in 2A.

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

Phase 6A (the not-found page) changed only the view: the new design, `noindex` as before, search, home, Discover and
popular links. The three steps above are build and Pages configuration and must ship together (a `404.html` without the
rewrites would answer 404 for every app route), so they were left for their own change.

**Done in SEO S4b** (all three steps): `npm run build` runs `scripts/app-shell.mjs` after `vite build` (Pages builds with
`npm run build`); `public/_redirects` rewrites every route of `routes.jsx` to `/app-shell` with 200 after the 301s, each
fixed route also with a trailing slash (Pages matches `/login` exactly, not `/login/`, which answered 200 before); and
`public/_headers` marks `/app-shell` and `/404` noindex. Checked with `wrangler pages dev dist`: every route 200 with the
shell, `/` 200, the 301s unchanged, the files of `public/` and `dist/assets` 200 with their own type, unknown paths
(`/no-such-page`, `/novel`, `/contests/nope`, `/LOGIN`, a missing asset) 404 with the shell.
`cloudflare-worker/tests/pages-headers-and-redirects.mjs` fails when a route has no rewrite. Pages matches case
(`/Android` is now a 404 for people; crawlers get the worker's page).

## 2. Titles, descriptions and structured data that differ between the app and the crawler HTML

Google gets the worker's HTML on the worker's routes but may also render the app (and people share what the app
shows). Align the app to the worker unless noted; move each value into `src/utils/seo.js` and import it in both.

| Page | App (`src/`) | Worker (crawlers) | Align to |
| --- | --- | --- | --- |
| Novel `/novel/:slug` title | «{title} - سرد \| منصة الروايات العربية» (`src/pages/novel/page.jsx`) | `novelTitle(novel)` (since batch 2) | `novelTitle(novel)` from `src/utils/seo.js` (§5b) |
| Novel description | `summary.substring(0, 160) + "..."` | `novelDescription(novel, { free })` (since batch 2) | `novelDescription` from `seo.js` (§5b) |
| Novel canonical / og:url | `https://www.sardnovels.com/novel/${novelSlug}`: the URL's own parameter, not encoded, as typed | the API's slug, `encodeURIComponent`-ed | the API's slug, encoded |
| Novel JSON-LD | `Book` with `genre` as one joined string, `numberOfPages`, `aggregateRating` from `overallRating` with `reviewCount`, author URL not encoded, no `BreadcrumbList` | `Book` with `genre` as a list, `dateModified`, `aggregateRating` from `totalAverageScore` with `ratingCount` (only once rated), `BreadcrumbList` (genre > novel) | the worker's |
| Novel keywords | `<meta name="keywords">` | none | drop it (ignored by Google) |
| Chapter JSON-LD | `Article` (`headline`, `image`) | `Chapter` (`position`, `isAccessibleForFree`, `isPartOf` Book) + `BreadcrumbList` | `Chapter` |
| Chapter description, og:description | «اقرأ {chapter} من رواية {novel} بقلم {author}. {content 120}...» and «اقرأ {chapter} من رواية {novel}» (the writer goes: §5c) | `chapterDescription(...)` (since batch 2), same for og | `chapterDescription` from `seo.js` (§5c) |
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

**SEO S4b** aligned the rest of this table, with the worker's builders moved into `seo.js` unchanged (its crawler HTML
stayed byte for byte the same): novel `Book` + trail, genre tags and JSON-LD, profile `ProfilePage` + trail and the
worker's description (the app reads the works' first 12, the worker 50), `BreadcrumbList` on the legal pages, `/android`
and `/delete-account`, home `Organization` (§5e), and the worker's `/about` h1 is the app's (`ABOUT_HEADING`). Wiki and
entry pages take the worker's title, description and JSON-LD only once the app knows the novel: the API's answer
carries it from backend #98 (not on production on 2026-12-15), or the novel page or list put it in the cache; a direct
load names the entries as before.

## 3. Pages to render for crawlers once their content can be shared

- **`/authorsbenefits`, `/earnings`: done in SEO S7.** Their texts, titles and descriptions are plain data in
  `src/content/authors-benefits-page.js`, `earnings-page.js` and `writer-pages.js`, read by the app's pages and by the
  worker's (`renderAuthorsBenefits`, `renderEarnings`); both are in the sitemap, the crawler footer and
  `public/llms.txt`. An icon is a name there, which each page maps to its component. Change a text in those files only:
  `cloudflare-worker/tests/writer-pages.mjs` fails on Arabic written into the components, and on a text the worker's page
  doesn't show. The copy, the number of writers included, is as the owner approved it.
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
- The worker imports `src/locale/ar/account.json` (`deleteAccount.*`) for `/delete-account`: keep those keys, or
  change the worker with them.

## 5. SEO batch 2 (2026-12-13): what the worker does now and the app must match

The worker took these on its own (crawlers only). Each value comes from a shared helper, so the app gets the same by
importing it. Nothing here is in `src/pages` or `src/components` yet: the redesign owns them.

### 5a. Renamed novels: send people from an old slug to the current one

Crawlers get one 301 from the worker. People get the app, which today shows «الرواية غير موجودة» for an old slug (and
for every chapter under it). The worker doesn't redirect people on purpose: it would have to call the API on their
requests, and its cached novel list can be an hour old, so right after a rename it could send the novel's *new* slug
to the old one (and browsers keep a 301). The app has fresh data and only needs it on a miss:

- In the novel page and the chapter reader (`src/pages/novel/page.jsx`, `src/pages/novel/chapter-reader.jsx`): when
  `GET /api/novel/{slug}` answers 404 and the slug starts with five hex characters and a dash (`/^[0-9a-f]{5}-/i`),
  call `GET /api/novel?pageNumber=1&pageSize=1000` (every public novel: id, slug, title) and keep the novels whose slug
  starts with the same five characters (case-insensitive).
- Exactly one: `navigate(`/novel/${encodeURIComponent(slug)}${chapter ? `/chapter/${chapterId.toLowerCase()}` : ""}${search}`, { replace: true })`.
  None or several: the not-found view as today (with `noindex`, §1a).
- Never navigate to the slug that was asked for (no loop when the API can't find its own slug).
- A small backend endpoint (`GET /api/novel/by-prefix/{5 hex}` returning the current slug) would save the list
  request; the list works today.
- **Done in Phase 1B** (`useOldSlugRedirect`, used by the novel page and the chapter reader; the rule is
  `findRenamedSlug` in `src/pages/novel/details/novel-page.js`, unit-tested).

### 5b. Novel page

| What | Helper (`src/utils/seo.js`) | Today in the app |
| --- | --- | --- |
| `<title>` | `novelTitle(novel)`: «رواية {title}[ كاملة] - قراءة وتحميل \| سرد» (the title as its writer typed it; «كاملة» when the novel is complete, `isCompleteNovel`, and its title doesn't say so already; no writer; never «رواية رواية»; past 60 characters our words go, never the title's) | «{title} - سرد \| منصة الروايات العربية» |
| description, og/twitter description | `novelDescription(novel, { free })` (no writer), `free` = the chapter list is not empty and no chapter `isLocked` | `summary.substring(0, 160)` |
| og:title | `novel.title` (no account name: it is often the uploader's) | the title |
| robots | `noindex, follow` when the novel has no published chapter (`chapterCount === 0` or an empty chapter list) | indexable |
| visible text | a status line «الحالة: مكتملة / مستمرة» (`isCompleteNovel(novel)`), and the download question and answer from `novelDownloadFaq(novel, { free })`: `question` as a heading, `answer` as a paragraph with `appLinkText` linked to `/android` | none |
| links to other novels | «روايات أخرى نشرها {account display name}» (the account's other novels with chapters, newest first, up to 12) and «روايات مشابهة» (6 novels with chapters sharing a genre, the main genre first, not the author's own), as real `<a href>` links with the title as text. The worker picks the similar ones from `/api/seo/sitemap` + `/api/novel`; the app can use the same lists, or `GET /api/novel/{id}/recommendations?count=6` (exists, not checked against the worker's choice) | none |

No `FAQPage` JSON-LD: Google no longer shows FAQ rich results, and the visible text is what search and AI answers read.

**Done in Phase 1B** (`src/pages/novel/page.jsx`, `details/NovelMeta.jsx`): title, description (with `free`), og:title,
`noindex, follow` without a published chapter, the canonical and og:url as the encoded API slug, no keywords; the
status in the header stats, the download question and answer, «روايات أخرى نشرها …» (the account's works) and «روايات
مشابهة» (the recommendations, without the author's own; near-duplicates are not filtered as the worker does). The not-found
view of a novel is `noindex`. The Book JSON-LD and the trail are the worker's since SEO S4b (`novelBookJsonLd`,
`novelBreadcrumbJsonLd` in `seo.js`).

### 5c. Chapter reader

**Done in Phase 1C** (`src/pages/novel/reader/ReaderMeta.jsx`): the title (`chapterPageTitle`, now in `seo.js` and used
by the worker too), the description and og/twitter description (`chapterDescription`), og:title the title,
`og:image:alt`, robots `noindex, follow` for a thin chapter (not a locked one) and otherwise the worker's
`index, follow, max-image-preview:large`, the canonical and og:url the API's slug,
encoded, with the chapter id in lower case, no keywords or `article:author`, and the worker's `Chapter` and
`BreadcrumbList` JSON-LD (`chapterJsonLd`, `breadcrumbListJsonLd`, moved into `seo.js` from the worker, which renders
the same bytes with them). Compared with the worker's page for the same data: title, description, canonical, og tags and
both JSON-LD blocks are equal, and so is robots: the worker sends `index, follow, max-image-preview:large` for an
indexable chapter (in the meta tag and in `X-Robots-Tag`), and since the Phase 1C review the app writes the same string.

- description and og/twitter description: `chapterDescription({ novel, title, position, texts: chapterTexts(chapter.paragraphs), locked })`
  («{chapter} من رواية {novel}: {the story's first words}», author's notes before the story skipped, no writer; since SEO
  S7 a locked chapter's: that it is in early access, never the novel's summary);
  today «اقرأ {chapter} من رواية {novel} بقلم {author}. {content 120}...».
- robots `noindex, follow` when `!chapter.isLocked && isThinChapter(chapterTexts(chapter.paragraphs))` (under
  `CHAPTER_MIN_LETTERS` = 50 letters in every paragraph kind: «.» with «..», empty test posts, title-only pages).

### 5d. Genre page (`src/pages/genre/GenrePage.jsx`)

- Title and description already come from `genrePageTitle` / `genrePageDescription` and changed with them (the SEO
  meta golden test was updated on purpose).
- Show `genrePageIntro(genreLabel)` (three or four sentences since batch 3, from `src/content/genre-pages.js`) under
  the heading; the worker shows it above the novel list.
- Since batch 3 the worker also shows «أحدث روايات …» (`genreNewestHeading(genreLabel)`): the genre's six newest novels
  with a published chapter, newest by when their first chapter came out, minus those the page already lists. The app
  can show the same from `GET /api/genre/{slug}/novels?Sorting=newest` (by creation date; it also lists novels without
  chapters, which the worker leaves out).
- Done in SEO S4b: `twitter:card summary_large_image`, the default `og:image`, the `CollectionPage` and `BreadcrumbList`
  JSON-LD (`genreCollectionJsonLd`, `genreBreadcrumbJsonLd`). «أحدث روايات …» is in the app since SEO S6 (5g).

### 5e. Structured data

- Home (`src/pages/home/page.jsx`): add `organizationJsonLd()` next to `websiteJsonLd()` (`PageMeta`'s `jsonLd` takes
  one object today: give it a list, or render two scripts). Same `@id` as the WebSite's publisher.
- `/android`: no `SoftwareApplication` for now (Google needs a real rating or review for it, and Search Console reports
  the block as an invalid app item without one).

### 5f. SEO batch 3 (2026-12-13)

- **Near-duplicate novels** (`indexing-decisions.md`): the worker marks two copies `noindex, follow` (one with a
  canonical to the kept novel, and its chapters to the kept chapters). The app's novel and chapter pages set
  `index, follow` and their own canonical for them once JavaScript runs; Google takes the stricter robots, so this only
  matters for consistency. When the app's pages move to the shared helpers, give it the same decision (a small backend
  field, or the worker's rule in `cloudflare-worker/near-duplicates.js` moved to `src/utils/`).
- **Trailing slashes** need nothing in the app: the worker answers them with a 301 before the app is reached.
- **Covers in lists**: the worker's alt text and the app's cover component's are `novelCoverAlt(title)`
  (`src/utils/novel-word.js`): «غلاف رواية {title}», without our «رواية» when the title begins with it.

### 5g. SEO S6 (2026-12-20): blocks shown to people and crawlers alike

Every block below is in the worker's crawler HTML and in the app, picked by the same helpers in `src/utils/seo.js` from
the same API answers, so both list the same novels in the same order (the dates excepted: see the novel page).

- **Genre page, first page**: the sentence after the intro naming the three most read novels with links
  (`genreMostRead`, from the popular list the page shows anyway; `src/content/genre-pages.js` still names no novel;
  since SEO S7 it passes over a novel without a published chapter. The genre list doesn't send `chapterCount`: the worker
  takes it from its novel list, and the app names the novel until `NovelInRankingDto`, the list's DTO in the backend,
  carries the count, which it then needs no change to use), and
  «روايات … مكتملة على سرد» (`genreCompleteHeading`): one request, `GET /api/genre/{slug}/novels` with
  `genreCompleteQuery()` (28 asked for, `IsCompleted=true`, most read first), of which the first 8 the page's own list
  doesn't show (`completeNotListed`); fewer is fine and none hides the shelf. Only on the first page and when the list
  isn't filtered by status (`completed`), on both sides. Every page: «أحدث روايات …» (six newest with a published
  chapter, less those listed: `newestNotListed`); the app reads `GET /api/search/novels?genres={slug}
  &withChapters=true&sortBy=Newest`, the worker its catalog by creation date (it also leaves out near-duplicate copies,
  which the app can't tell). Both put the shelves after the list and its page links (`src/pages/genre/GenreLinks.jsx`).
- **Chapter page**: «روايات مشابهة», three novels in a row from the novel page's own «روايات مشابهة», where the
  chapter's id says. One source and one helper on both sides: the reader's two requests,
  `GET /api/novel/{id}/recommendations?count=12` (`recommendationsPath`; deterministic, cached 6 h by the backend) and
  the author's novels `GET /api/myworks/user/{authorId}?pageNumber=1&pageSize=50` (`authorWorksPath`), picked by
  `chapterSimilarShelf` (the recommendations less the author's novels, six, then three by the chapter id). The app asks
  only near the end of the chapter (`ReaderSimilarNovels.jsx`); the worker keeps the two answers (only the fields the
  block needs) an hour per novel at the edge (`chapter-similar-v1` in `caches.default`). Either request failing hides
  the block on both sides, and the worker's page is then partial (cached 5 minutes); an empty answer is no failure.
  Guarded by `cloudflare-worker/tests/genre-chapter-and-novel-links.mjs` and `tests/visual/reader.spec.js` on the same
  answers.
- **Novel page**: «آخر تحديث: {day}» after the status, the newest published chapter's day (`latestChapterDate`), with the
  exact UTC instant in `<time datetime>`. Each page is consistent with itself: the app writes the reader's own day
  (`formatDate`), as its chapter list dates the chapters; the worker, which has no reader's time zone and dates nothing
  else, writes the UTC day (`formatUtcDate`).
- **Wiki**: the h1 is `wikiHeading(novel)` («موسوعة رواية …»), never the section shown (often «غلاف»).
- **Social accounts** (`src/constants/social.js`): the Organization's `sameAs`, the footer's «تابعنا» row (the app's
  icons, the worker's text links), and a line on /about; `rel="me noopener"`, a new tab.
