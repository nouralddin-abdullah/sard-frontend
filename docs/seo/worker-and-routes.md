# SEO worker and routes

How www.sardnovels.com answers search engines and people today (2026-12-13), written before the web UI redesign so
the redesign keeps it working. Updated the same day with the crawler fixes (http -> https, `/delete-account`, 404s,
`public/_headers`, `/explore`); which pages are indexed and why: `indexing-decisions.md`; zone settings for the owner:
`cloudflare-settings.md`; what is left for the app: `spa-followups.md`. Behaviour marked "since the 2026-12 fixes"
is live once the worker is deployed and `main` is deployed to Pages. Sources: `cloudflare-worker/seo-worker.js`, `cloudflare-worker/wrangler.toml`,
`cloudflare-worker/DEPLOYMENT.md`, `src/utils/routes.jsx`, `src/utils/seo.js`, `src/utils/site-routes.js`,
`src/components/common/PageMeta.jsx`, the pages' react-helmet-async tags, `public/_redirects`, `public/robots.txt`, and
a crawl of the live site with `scripts/seo-check/check.mjs` (result: `scripts/seo-check/baseline-2026-12-13.json`).

## How a request is answered

The React app (Vite SPA) is served by Cloudflare Pages: every app route is rewritten to the shell with status 200
(`public/_redirects`) and, since SEO S4b, any other path answers 404 with the same shell, whose not-found page also
says `noindex` (`spa-followups.md` §1b; before, every unknown path got `index.html` with status 200). The SEO worker
`sard-seo-worker` sits in front of the app on the routes in `wrangler.toml` only; what it passes on reaches Pages at the
same address. On those routes it does, in order:

1. **Legacy redirects, for everyone** (before crawler detection and caching): `/home` and `/home/` -> 301
   `https://www.sardnovels.com/`, `/about/` -> 301 `https://www.sardnovels.com/about`, query string kept
   (`canonicalRedirectTarget` in `src/utils/site-routes.js`). `public/_redirects` has the same three rules as a fallback,
   and the app's `CanonicalRedirect` replaces the URL client-side.
   **Trailing slashes, for everyone** (since SEO batch 3): a page the worker renders, asked for with a trailing slash
   (`/genre/{slug}/`, `/novel/{slug}/`, a chapter, `/profile/{name}/`, the wikis, `/android/`, the legal pages,
   `/delete-account/`), is one 301 to `https://www.sardnovels.com` + the path without the slash, query kept (http
   included, so still one hop). For crawlers (GET) the page without the slash is made and cached first: if it is itself
   a 301 (a renamed novel's old slug, an old user name) that 301 is the answer, if it is a 404 the 404, so the hop goes
   straight to where the page is. App-only paths (`/novel/{slug}/leaderboard/`, ...) are not touched.
2. **http -> https, for everyone** (since the 2026-12 fixes): `http://www.sardnovels.com/{path}?{query}` -> 301
   `https://www.sardnovels.com/{path}?{query}`, any method, before anything is rendered; only on the site's host.
   `wrangler dev` hands the worker the route's host with its own scheme (http), so run it with
   `--upstream-protocol https` (see `DEPLOYMENT.md`).
3. **Sitemap, for everyone**: `/sitemap.xml` (and `/sitemap-N.xml` once there are more than 50,000 URLs).
4. **Share images, for everyone**: `/api/og/novel/{slug}`.
5. **Crawlers** (user agent matches the `CRAWLER` regex: Googlebot and Google's inspection tool, GoogleOther,
   Storebot-Google, Bingbot, Yandex, DuckDuckBot, Applebot, and the link-preview bots of X/Twitter,
   Facebook, LinkedIn, Pinterest, Slack, WhatsApp, Telegram, Discord, Embedly, ...; since batch 2 also the AI search
   and answer crawlers that cite and link: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot,
   Perplexity-User, DuckAssistBot, and since SEO S7 MistralAI-User; not the training crawlers such as GPTBot or
   ClaudeBot, and since batch 3 not PetalBot or Baiduspider, which robots.txt keeps out: `indexing-decisions.md`) **and GET**: server-rendered HTML
   for the page types below, cached at the edge for an hour (five minutes when part of the API failed, marked
   `X-Sard-Partial: 1`). If the renderer can't get its main data (returns null) or throws, the request falls through
   to the app. A novel or chapter whose slug the API doesn't know (404 or 400) is checked against the novel list first
   (since batch 2): a renamed novel's old slug gets one 301 to its current page (below).
6. **Everyone else**: passed through to the app unchanged.

Routes (`wrangler.toml`; a pattern without `*` matches that exact URL with no query string):

| Route | Crawlers get | People get |
| --- | --- | --- |
| `www.sardnovels.com/` | Home HTML | the app |
| `www.sardnovels.com/home*` | 301 to `/` (only `/home`, `/home/`; other `/home...` paths: the app) | same 301 |
| `www.sardnovels.com/about*` | Landing HTML at `/about`; 301 for `/about/` | the app; 301 for `/about/` |
| `www.sardnovels.com/genre/*` | genre pages | the app |
| `www.sardnovels.com/profile/*` | member profiles | the app |
| `www.sardnovels.com/novel/*` | novels, chapters, novel wikis | the app |
| `www.sardnovels.com/api/og/*` | share image (JPEG) | same |
| `www.sardnovels.com/sitemap*` | sitemap XML | same |
| `www.sardnovels.com/privacy*`, `/terms*`, `/guidelines*` | the legal pages, full text | the app |
| `www.sardnovels.com/android*` | the Android app page | the app |
| `www.sardnovels.com/authorsbenefits*`, `/earnings*` | the writers' pages (since SEO S7) | the app |
| `www.sardnovels.com/delete-account*` | what deleting an account does (since the 2026-12 fixes) | the app |
| `www.sardnovels.com/completed*` | the complete novels by genre (since 2026-12-24) | the app |

Everything else (`/?any-query`, `/leaderboard`, `/search`, `/help`, `/register`, ...) is the app's `index.html` shell
for crawlers too: title `سرد - منصة القراءة والكتابة العربية`, the default description, `robots index, follow`, no
canonical, no links; the real title, canonical and tags appear only after JavaScript runs. Since the 2026-12 fixes,
`public/_headers` adds to those responses: `X-Robots-Tag: noindex` on sign-in, account and authoring pages and on the
public pages decided not worth indexing (`/leaderboard`, `/help`, `/contests/*`, `/metwekpeida`; list and reasons in
`indexing-decisions.md`), and `Link: <https://www.sardnovels.com/>; rel="canonical"` on `/` with any query string (a
route can't match `/?...` without taking the whole site). `public/_redirects` 301s `/explore` to `/search`.

Host and protocol (crawl of 2026-12-13): `https://sardnovels.com/*` -> 301 to `https://www.sardnovels.com/*` (one hop);
`http://sardnovels.com/` -> 301 `https://sardnovels.com/` -> 301 `https://www.sardnovels.com/` (two hops);
`http://www.sardnovels.com/*` -> 301 to https for people, but **200 for crawlers on the worker's routes** (the worker
rendered on http too; the canonical points to https). Since the 2026-12 fixes the worker answers http with the 301
itself, for everyone; the two-hop bare-domain redirect is a zone setting (`cloudflare-settings.md`).

## What the worker emits

Every crawler page uses one template (`html()` in the worker): `<html lang="ar" dir="rtl">`, `<title>`, meta
description, meta robots (default `index, follow, max-image-preview:large`, mirrored in the `X-Robots-Tag` header),
an absolute `rel=canonical` on `https://www.sardnovels.com`, `og:title/description/image (+type, width, height,
alt)/url/type`, `og:locale ar_AR`, `og:site_name سرد`, `fb:app_id`, `twitter:card summary_large_image` with title,
description and image, JSON-LD blocks, and the header `X-Rendered-By: Cloudflare-Worker`. The body has a site header
(links to `/` and, since SEO S7, four genre pages with their phrases, «روايات رومانسية» and so on: `HEADER_GENRES`,
four genres with many novels; before, `/` twice and the `noindex` `/leaderboard`; plus a breadcrumb trail), the page's
content, and a footer linking the 10 genres, since SEO S7 the writers' pages («للكتّاب»: `/authorsbenefits`,
`/earnings`), `/android`, «عن سرد» (`/about`, since SEO S5), the three legal pages and `/`. No `hreflang` (the site is
Arabic only).
Covers in crawler HTML (list thumbnails, the novel page's cover, `Book.image`) and in the sitemap's image entries come
from `https://www.sardnovels.com/cdn/covers/…` for standard covers since SEO S5 (`proxiedCoverUrl`); legacy covers keep
their bucket URL.

| Page | URL | Title | Canonical | JSON-LD | Notes |
| --- | --- | --- | --- | --- | --- |
| Home | `/` | `HOME_TITLE` (`src/utils/seo.js`) | `https://www.sardnovels.com/` | `WebSite` with `SearchAction` -> `/search?q={search_term_string}`; `Organization` (`organizationJsonLd`: logo, `sameAs` the Google Play listing; since batch 2) | h1 «اكتشف الروايات العربية على سرد»; trending, newest and all-time lists (12 each) linking `/novel/{slug}` and `/genre/{slug}`, each novel with its cover (since batch 3: `<img>` of the 320 px file, alt «غلاف رواية {title}», 160×240, inside the novel's link); the genre list |
| Landing | `/about` | its own since 2026-12-22, «عن سرد \| منصة عربية لقراءة الروايات وكتابتها», with its own description (`ABOUT_META` in `src/content/about-page.js`; `SITE_TITLE` and `LANDING_DESCRIPTION` before) | `/about` | `AboutPage` with the page's description, about the home page's `Organization` (`aboutPageJsonLd`, since SEO S5; the app writes the same) | after the h1, «ما هو سرد؟»: what Sard is and who runs it, the owner's words with links to `/android` and the support e-mail, from the same module as the app's section (`ABOUT_SARD`); then the wiki paragraph, the social accounts, trending and newest lists (with covers, since batch 3), genres |
| Genre | `/genre/{slug}` and `?page=N` | `genrePageTitle` («روايات {genre} عربية - اقرأ أونلاين \| سرد», «... عربية - صفحة N \| سرد»; the phrase, description and a two- or three-sentence intro per genre from `src/content/genre-pages.js` since batch 2) | page 1: `/genre/{slug}`; page N: `/genre/{slug}?page=N`; with `sorting` (other than `popular`) or `completed`: page 1 | `CollectionPage` (`ItemList`), `BreadcrumbList` | slug must match `^[a-z0-9-]{1,64}$`; unknown genre or page past the last: 404; empty genre: `noindex, follow`; `rel=prev/next` and a numbered pager `?page=N`; since batch 3 the intro is three or four sentences, the list shows covers, and «أحدث روايات …» (`genreNewestHeading`) links the genre's six newest novels with chapters (by when their first chapter came out, from the novel list) that the page doesn't list already, with covers; since SEO S5, on the first page, a sentence naming the genre's three most-read novels with links (`genreMostRead`, from the page's most-read list; since SEO S7 less those without a published chapter, which the list keeps: the chapter counts come from the novel list, as the genre list doesn't send them) and «روايات {genre} مكتملة على سرد» (`genreCompleteHeading`: up to 8, most-read first, status Completed from `?IsCompleted=true` plus the page's novels with «مكتملة» in the title; one more API call) |
| Profile | `/profile/{username}` | `profileTitle` («روايات {name} \| سرد» for authors, «{name} \| سرد») | `/profile/{current username}` | `ProfilePage` (`Person`), `BreadcrumbList` | an old user name 301s to the current one; members without a published novel, and since SEO S5 authors none of whose novels has a published chapter and whose bio says nothing: `noindex, follow` (`isIndexableProfile`); description: the bio from 20 letters on, else the novels' titles; `sardnovels-official`: `ProfilePage` about the home page's `Organization`; og:type `profile` |
| Novel | `/novel/{slug}` | `novelTitle` («رواية {title}[ كاملة] - قراءة وتحميل \| سرد», the title as typed, «كاملة» when the novel is complete (`isCompleteNovel`) and its title doesn't say so already, no writer; since batch 2); past 60 characters our words go, never the title's; og:title the title only | `/novel/{API slug}` (encoded); a near-duplicate copy with the kept novel's chapters: the kept novel's | `Book` (with `AggregateRating` once rated; since batch 3 `publisher` = the home page's `Organization` by `@id`, and `isAccessibleForFree`: true when no published chapter is locked, false when one is, unsaid without chapters), `BreadcrumbList` (genre > novel) | description `novelDescription` (read on Sard or download in the app, then the summary; no writer); status line; the download question and answer (`novelDownloadFaq`, links `/android`); og:image `/api/og/novel/{slug}?v={cover version}`; links: author (`rel=author`), genres, wiki (`/novel/{novelId}/wikipedia`, up to 10 entries), every chapter, «روايات أخرى نشرها {account}» (up to 24 since SEO S5, 12 before; the account is often an uploader) and «روايات مشابهة» (6, plus up to 2 a page from the fill that gives every novel with chapters at least three links from other novels' pages); no published chapter: `noindex, follow`; a near-duplicate copy (since batch 3, `indexing-decisions.md`): `noindex, follow`; an old slug of a renamed novel: 301 |
| Chapter | `/novel/{slug}/chapter/{uuid}` | «{chapter} - {novel} \| سرد», both as typed | `/novel/{API slug}/chapter/{lower-case uuid}`; a near-duplicate copy's chapter that the kept novel has: that chapter's | `Chapter` (position, `isAccessibleForFree`, `isPartOf` Book; `dateModified` when the API gives `updatedAt`, since batch 3: it doesn't yet), `BreadcrumbList` | full text (locked chapters: the lock message); description `chapterDescription` («{chapter} من رواية {novel}: {story}», author's notes skipped, no writer; since batch 2; notes judged line by line since SEO S5; since SEO S7 a locked chapter's says it is in early access, not the novel's summary); under 50 letters (`isThinChapter`), or a near-duplicate copy's chapter the kept novel has (since batch 3): `noindex, follow`; `article:published_time`; prev/next chapter links (`rel=prev/next`) and the novel; since SEO S5 three of the account's other novels and three similar ones (the novel page's first); under an old slug: 301 |
| Novel wiki | `/novel/{novelId}/wikipedia` | «موسوعة رواية {novel} \| سرد» | same URL | `CollectionPage`, `BreadcrumbList` | novelId must be a GUID of a public novel (drafts, deleted, unknown: 404); `noindex, follow` until one entry is worth indexing (`src/utils/wiki-pages.js`) |
| Wiki entry | `/novel/{novelId}/wikipedia/{entityId}` | «{name} - موسوعة رواية {novel} \| سرد» | same URL | `Article`, `BreadcrumbList` | the entry must belong to that novel; thin entries (under 150 letters of own text): `noindex, follow` |
| Legal | `/privacy`, `/terms`, `/guidelines` | from `src/utils/legal-pages.js` | the path without slash | `BreadcrumbList` | the whole text, built from `src/content/legal/*.ar.md` by `build-legal-pages.mjs` |
| Android app | `/android` | from `src/content/android-beta-page.js` | `/android` | `BreadcrumbList` (no `SoftwareApplication`: without a real rating Search Console reports it as an invalid app item) | Google Play links, screenshots, FAQ; its own share image |
| Writers | `/authorsbenefits`, `/earnings` | `META.title` of `src/content/authors-benefits-page.js` / `earnings-page.js` | the path without slash | `FAQPage`, `BreadcrumbList` (`writerPageJsonLd`; the app writes the same) | since SEO S7; every section of the app's page in its order, from the same modules (also `src/content/writer-pages.js`, `src/pages/earnings/worked-example.js`, `src/constants/payout-rules.js`), with a guest's buttons (`/register`, `/login`); without the sample screens (illustrations). Static: no API call |
| Account deletion | `/delete-account` | `deleteAccount.metaTitle` («حذف الحساب \| سرد») from `src/locale/ar/account.json` | `/delete-account` | `BreadcrumbList` | since the 2026-12 fixes; h1, what is deleted / kept without a name / lost, sign-in link (`nofollow`), support e-mail; the same strings the app shows |
| Not found | (any 404 above) | «الصفحة غير موجودة - سرد» | none | none | status 404, `noindex` (meta and header). Since the 2026-12 fixes also for a slug or user name the API answers with 400 (blank, unreadable), a slug that isn't valid percent-encoding, and a chapter id that isn't a GUID |

Trailing slashes: since batch 3, `/novel/{slug}/`, `/novel/.../chapter/{uuid}/`, `/genre/{slug}/`, `/profile/{name}/`,
the wiki pages, `/privacy/` (and the other legal pages), `/android/`, `/delete-account/` and the writers' pages are one 301 to the address
without the slash (step 1 above). Before, they answered 200 with the canonical without the slash.

Data comes from the public API (`API_URL`, GET only): `/api/novel/{slug}`, `/api/novel/{id}/chapter[/{chapterId}]`,
`/api/novels/{id}/entities[/{entityId}]`, `/api/genre`, `/api/genre/{slug}/novels`, `/api/User/{name}`,
`/api/myworks/user/{id}`, `/api/rankings/site-wide/{Trending|NewArrivals|AllTime}`, `/api/seo/sitemap`,
`/api/seo/duplicates`, `/api/novel`, `/api/novel/by-id/{id}`, and for the novel list
`/api/genre/{slug}/novels?Sorting=newest&PageSize=100` (covers).

**The novel list (since batch 2).** `novelCatalog()` joins `/api/novel` (every public novel: id, slug, title, created)
and `/api/seo/sitemap` (those with published chapters: author, genres, chapter count, and since batch 3 when the first
chapter came out) and keeps the result in the edge cache for an hour under
`https://www.sardnovels.com/__seo-worker/novel-catalog-v3.json` (an address no route serves; v3 since batch 3), five
minutes when part of it couldn't be read. Since batch 3 it also holds the near-duplicate decisions
(`cloudflare-worker/near-duplicates.js`, which reads the chapter lists of the few novels it must compare, at most 8; 4 on
2026-12-13). Novel, chapter and genre pages and the sitemap read it; a cold build costs the novel list, the sitemap data
and the backend's decisions (or, without them, those chapter lists). **The covers (since batch 3)** are kept apart under
`https://www.sardnovels.com/__seo-worker/novel-covers-v1.json` (an hour; five minutes when a list failed), from every
genre's novel list (`Sorting=newest`, 100 to a page, at most 3 pages a genre: `/api/novel` and `/api/seo/sitemap` carry
no covers; all 156 public novels were in a genre list on 2026-12-13). Only the genre pages (their newest novels) and the
sitemap (its images) read them, so novel and chapter pages never pay the ten genre calls. Novel pages take their «روايات أخرى نشرها …» / «روايات مشابهة» links from it
without another API call; the similar ones share the novel's genres (main genre first) in an order seeded by the
novel's id, so the links spread over the genre and stay the same between renders.

**Near-duplicates from the backend (since 2026-12).** The catalog build asks `/api/seo/duplicates` (10 s timeout)
alongside the novel list and the sitemap data: the decisions the backend's sitemap was built with, by the same rule
(ported in `Sareed-novels-backend` `Application/Seo/Sitemap/NearDuplicates.cs`, served by
`Controllers/SeoController.cs`), in the catalog's own shape. It is used as it is, and no chapter list is read (a cold
build is the novel list, the sitemap data and this answer; it was those two and up to 8 chapter lists, 4 on 2026-12-21),
when it is a 200 that is fresh, valid and still true: fresh means not a complete answer with a `max-age` under an hour
(the backend's old copy, served while it rebuilds; no `max-age` counts as fresh, as for the sitemap); valid means an
object of copy id -> `{ keep, same, chapters }`, `chapters` only when `same` (null allowed otherwise), every id a GUID
(the ids are lower-cased); still true means checked against the catalog's novel list and sitemap data, which can be up
to an hour newer: the kept novel is public with published chapters, a copy that is the same has published chapters and
maps every one of them to a chapter the kept novel has published, a copy that isn't is still near-empty (a decision
about a copy that is no longer public is left out). `X-Sard-Partial: 1` on it makes the catalog partial (five minutes).
The backend sets that header for the whole snapshot, covers included, so once a genre has more than 300 novels every
answer would be partial and novel and chapter pages would be kept five minutes instead of an hour (not reachable with
today's 156 public novels; the backend needs a flag of its own for the decisions first). Anything else (a 404 from an
API before it, the backend's 503 while it has no sitemap yet, an error, a stale answer, a body with even one malformed
or out-of-date entry, no sitemap data to check it against) and the worker decides itself with `near-duplicates.js` as
before; the two sources are never mixed. Each build logs one line: `catalog duplicates: api`, or `catalog duplicates:
worker (<why>)` as a warning (an error for an answer that is malformed or out of date). On 2026-12-21 both gave the same
decisions on production (2 copies, 1 of them the same work). A change to the rule goes into both `near-duplicates.js`
and `NearDuplicates.cs`.

**Renamed novels (since batch 2).** A rename gives the novel a new slug and the API forgets the old one, but the first
five characters of a slug are the novel's id's (`<5 hex>-<title>`). When `/api/novel/{slug}` answers 404 or 400 and
exactly one public novel in the list has the same prefix, the worker asks `/api/novel/by-id/{id}` for its current slug
(fresh, so an hour-old list can't point at a slug that was just replaced) and answers one 301 to
`/novel/{current}` or `/novel/{current}/chapter/{lower-case id}`, query kept. No match, several matches, a draft, a
chapter the novel doesn't have (the API's 404 or 400), or the API's own slug: the 404 as before. The API failing on the
way (no novel list, or the call by id or the chapter check failing with no answer, a 5xx or another status): the request
goes to the app, as for any page whose data can't be read, never a 404 for a page that exists. `/api/og/novel/{old
slug}` serves the current novel's share image the same way. Crawlers only: people at an old slug still get the app's
«الرواية غير موجودة» until the app does its own lookup (`spa-followups.md` §5a).

## Sitemap

`/sitemap.xml` lists, from `/api/seo/sitemap` and `/api/genre`: home (`lastmod` = newest novel change, priority 1.0),
`/about`, the three legal pages, `/delete-account` (since the 2026-12 fixes; `/leaderboard` was dropped then: it is
`noindex`), `/android`, since SEO S7 the writers' pages (`/authorsbenefits`, `/earnings`: priority 0.5, no `lastmod`),
the genres that have novels (`lastmod` = their newest novel), every public novel (since batch 3 with its cover as an `<image:image><image:loc>` entry, the URL the novel page's
`<img>` shows, namespace `http://www.google.com/schemas/sitemap-image/1.1`, after `<priority>` as sitemap.xsd orders
it) and its chapters (`lastmod`: when it came out, or since SEO S7 when it was edited after that, from `updatedAt`, a
field `/api/seo/sitemap` sends only for those chapters; without it, as before. An edit moves nothing else: not the
novel's `lastmod`, the genre's, the profile's or the home page's, nor when the novel came out in the novel list; since
batch 3 without the near-duplicate copies and their chapters that point at the kept ones; without the novel list it lists them all, with no images, and is cached for five minutes), each novel's wiki and its entries (only those the API lists as having
real content), and the profile of every author with a public novel. All URLs are absolute on
`https://www.sardnovels.com`, slugs percent-encoded. Past 50,000 URLs it becomes a sitemap index of `/sitemap-N.xml`;
below that `/sitemap-N.xml` is 404. If the API can't be read the sitemap answers 503 with `Retry-After: 600`. Cached for
an hour. On 2026-12-13 it had 1,996 URLs: 1,794 chapters, 129 novels, 54 profiles, 10 genres, 2 wiki pages and the 7
fixed pages.

**Who builds it (since 2026-12, the owner's choice):** the backend builds the same XML, byte for byte, from the same
rules (`Sareed-novels-backend` PR #100: `GET /api/seo/sitemap.xml` and `/api/seo/sitemap-{n}.xml`, built at most once an
hour and kept in its memory, served stale while it rebuilds: `Controllers/SeoController.cs`, `Seo/SitemapCache.cs`,
`Application/Seo/Sitemap`). The worker asks the backend
first (10 s timeout) and passes its copy on as it is when it is a whole sitemap of this site: the XML declaration, a
urlset (or for `/sitemap.xml` a sitemap index) that is closed at the end, at least one page and no page on another
host. `X-Sard-Partial: 1` and a shorter `max-age` from the backend carry over (five minutes for a partial copy or one
served while rebuilding). Anything else (a 404 from an API before PR #100, the backend's 503 while it has no sitemap,
an error, a timeout, an answer that fails those checks) and the worker builds the sitemap itself as described above,
and logs why (a warning, or an error for a 200 that isn't a whole sitemap). The response says who made it:
`X-Sard-Sitemap: api` or `worker`. A change to what the sitemap lists goes into both builders (the worker's in
`seo-worker.js`, the backend's in `Application/Seo/Sitemap`), or the worker's copy stops being the same as the backend's.
Passing the live sitemap (595 KB) on costs about 2 ms of CPU warm, less than building it.

robots.txt (`public/robots.txt`) allows everything except `/api/` (but allows `/api/og/`) and `/admin/`, and declares
the sitemap. Live, Cloudflare's managed robots.txt is put in front of it: a `Content-Signal` line in an extra
`User-agent: *` group and `Disallow: /` groups for AI and some other crawlers (including Google-Extended and
GoogleOther, not Googlebot).

## URLs and parameters the worker and the app link to or assume

- `/novel/{slug}`: slug = `<5 hex>-<title with dashes>` as stored by the API, Arabic and punctuation kept (`"`, `(`,
  `)`, Arabic digits, double dashes), percent-encoded in links. The worker renders whatever slug the API resolves and
  makes the API's slug canonical.
- `/novel/{slug}/chapter/{chapterId}`: chapter GUID, lower-case in links and canonicals (the worker accepts any case).
- `/novel/{novelId}/wikipedia` and `/novel/{novelId}/wikipedia/{entityId}`: GUIDs (the novel's id, not its slug).
- `/genre/{slug}`: English slugs `romance, action, fantasy, science-fiction, mystery, thriller, drama, comedy, horror,
  adventure` (`src/utils/genreSections.js`); `?page=N` is its own page; `?sorting=` and `?completed=` are filtered
  views (canonical: page 1).
- `/profile/{username}`: `?tab=about-me|my-works|reading-lists|points` (app only; canonical without it); shared posts
  link `/profile/{username}?post={postId}` (the app ignores `post` and opens the profile).
- `/search?q=`: the `SearchAction` target in the home page's JSON-LD; the app marks search pages `noindex, follow`.
- `/api/og/novel/{slug}?v={version}`: the version changes with the cover.
- Internal links in crawler HTML (crawl of 2026-12-13; the header's `/leaderboard` link went and the footer's writers'
  pages came in SEO S7): home links `/genre/{slug}`, `/novel/{slug}`, `/android`, the legal pages; novels link their
  chapters, genres, author and the shared header/footer; chapters link the novel, prev/next chapters and the author; genre pages link novels and the other genres.

## What the app itself renders (react-helmet-async)

`index.html` holds default tags marked `data-rh` (description, robots `index, follow`, OG and Twitter defaults, the
default title) and deliberately no canonical. Pages replace them with `PageMeta` (`src/components/common/PageMeta.jsx`:
title, description, robots, canonical, og:*, twitter:*, JSON-LD) or their own `<Helmet>`:

| Route | Tags | Canonical | Crawler HTML from the worker |
| --- | --- | --- | --- |
| `/` | PageMeta, `WebSite` JSON-LD | `/` | yes |
| `/about` | PageMeta with its own title and description (`src/content/about-page.js`, the worker's too), `AboutPage` JSON-LD (since SEO S5) | `/about` | yes |
| `/novel/:novelSlug` | Helmet («{title} - سرد \| منصة الروايات العربية»), `Book` JSON-LD | from the URL's slug | yes |
| `/novel/:novelSlug/chapter/:chapterId` | Helmet, `Article` JSON-LD | from the URL's slug and id | yes |
| `/novel/:novelId/wikipedia`, `.../:entityId` | PageMeta | yes | yes |
| `/genre/:genreSlug` | Helmet (same title helpers as the worker) | yes, `?page=N` | yes |
| `/profile/:username` | PageMeta (same title helper as the worker) | yes | yes |
| `/privacy`, `/terms`, `/guidelines` | PageMeta | yes | yes |
| `/android` | PageMeta | yes | yes |
| `/delete-account` | PageMeta | yes | yes (since the 2026-12 fixes) |
| `/leaderboard`, `/help`, `/help/article/:id`, `/contests/*` | PageMeta | yes | no (shell); `noindex` header since the 2026-12 fixes |
| `/authorsbenefits`, `/earnings` | PageMeta, `FAQPage` and `BreadcrumbList` JSON-LD | yes | yes (since SEO S7) |
| `/metwekpeida` | Helmet | yes | no (shell); `noindex` header since the 2026-12 fixes |
| `/search`, `/library`, `/badges`, `/frames`, `/reading-list/:id`, `/profile/:u/list/:id`, `/profile/:u/badges`, `/novel/:slug/supporters`, `*` (not found) | `noindex` | no | no (shell) |
| `/login`, `/register`, `/forgot-password`, `/change-password`, `/auth/*`, `/settings`, `/notifications`, `/dashboard/*`, `/novel/:slug/leaderboard`, `/novel/create` | none (index.html defaults) | no | no (shell; `/novel/create` falls under the worker's novel route and is looked up as a slug); `X-Robots-Tag: noindex` from `public/_headers` since the 2026-12 fixes |

The worker imports the app's modules: `src/utils/seo.js` (which imports `arabic-text.js` and
`src/content/genre-pages.js`), `site-routes.js`, `legal-pages.js`, `android-beta.js`,
`genreSections.js`, `translate-genre.js`, `wiki-pages.js`, `chapter-date.js`, `date.js`, and
`src/content/android-beta-page.js`, `src/content/legal/*.ar.md` and `src/locale/ar/account.json` (the
`deleteAccount` keys); since SEO S7 for the writers' pages `src/content/authors-benefits-page.js`, `earnings-page.js`,
`writer-pages.js`, `src/pages/earnings/worked-example.js`, `src/pages/writers/faq.js`, `src/pages/writers/writer-cta.js`
and `src/constants/payout-rules.js` (none of them imports a component, an icon or anything of the browser). Moving or
renaming them breaks the worker's build.

## What the web redesign must not break

URLs and redirects

- [ ] Every URL pattern above keeps answering 200 at the same address: `/`, `/about`, `/android`, `/novel/{slug}`,
      `/novel/{slug}/chapter/{uuid}`, `/novel/{novelId}/wikipedia[/{entityId}]`, `/genre/{slug}` (+ `?page=N`),
      `/profile/{username}`, `/privacy`, `/terms`, `/guidelines`, `/delete-account`, `/leaderboard`, `/search`,
      `/help`, `/help/article/{id}`, `/login`, `/register`, `/forgot-password`, `/authorsbenefits`, `/earnings`,
      `/metwekpeida`, `/contests/*`, `/library`, `/reading-list/{id}`, `/profile/{username}/list/{id}`,
      `/novel/{slug}/supporters`, `/novel/{slug}/leaderboard`.
- [ ] Any URL that must change gets a permanent (301) redirect in one hop to its equivalent page, server-side
      (worker or `_redirects`), for every user agent, with the query string kept. Never to the home page as a
      catch-all, never a 302, never a chain.
- [ ] `/home`, `/home/` -> `/` and `/about/` -> `/about` stay 301 in one hop.
- [ ] `/explore` (an old URL that search engines still list) keeps its 301 to `/search` (`public/_redirects`); no
      `/explore` route without removing it.
- [ ] `public/_headers` keeps shipping (Pages reads it from `dist/`): the noindex headers and the home page's canonical
      header. A new private page gets a `noindex` rule there; a new public page must not match one
      (`cloudflare-worker/tests/pages-headers-and-redirects.mjs` checks every route in `src/utils/routes.jsx`).
- [ ] Canonical host `https://www.sardnovels.com`, no trailing slash on page URLs; `sardnovels.com` keeps redirecting
      to `www`.

Route parameters and slugs

- [ ] Novel slugs are used exactly as the API stores them (`<5 hex>-<title-dashes>`): no re-slugging, no transliteration,
      no lower-casing, no stripping of punctuation or Arabic digits, no new slug format. Links encode them as today
      (`encodeURIComponent`).
- [ ] Chapter URLs keep the novel slug plus the chapter GUID (lower-case); no chapter numbers or chapter slugs instead.
- [ ] Wiki URLs keep the novel's GUID (not its slug) and `wikipedia` as the path word.
- [ ] Genre slugs stay the 10 English slugs; `?page=N` stays the pagination parameter (1-based), `sorting` and
      `completed` stay filter parameters whose views canonicalize to page 1.
- [ ] Profile URLs stay `/profile/{username}`; `?tab=` values and `?post=` keep working (or are ignored), never 404.
- [ ] `/search?q=` stays the search URL (it is the `SearchAction` target).

The SEO worker

- [ ] `wrangler.toml` routes and the worker's path regexes still match every public page; a new public page type gets
      a route and a renderer (or a deliberate decision that the app shell is enough).
- [ ] The modules the worker imports keep their paths and exports, and titles/descriptions stay in the shared helpers
      (`src/utils/seo.js`, `legal-pages.js`, `android-beta.js`) so the app and the worker agree.
- [ ] Crawler HTML keeps its title, description, canonical, robots, OG/Twitter tags, JSON-LD types (`WebSite`,
      `Book`, `Chapter`, `CollectionPage`, `ProfilePage`, `Article`, `BreadcrumbList`), `<h1>`, and its internal links
      (home and genre lists, novel -> chapters, chapter -> prev/next/novel, footer genres and legal pages). The
      redesign is a UI change: the crawler HTML should not change at all unless on purpose.
- [ ] `/sitemap.xml` keeps listing the same URL types, absolute on `https://www.sardnovels.com`.
- [ ] `/api/og/novel/{slug}` keeps serving share images (link previews on WhatsApp, X, Facebook).
- [ ] robots.txt keeps `Allow: /api/og/`, the sitemap line, and no new `Disallow` for public paths (check for a leftover
      staging robots: `public/robots-dev.txt` must not ship as `robots.txt`).

The app's own tags (what people, and Google's JavaScript rendering, get)

- [ ] Every indexable page keeps setting its own `<title>`, description, canonical and OG/Twitter tags through
      react-helmet-async: `/`, `/about`, `/android`, novels, chapters, genres (incl. `?page=N`), profiles, wikis and
      entries, legal pages, `/leaderboard`, `/help` and its articles, `/delete-account`, `/contests/*`,
      `/authorsbenefits`, `/earnings`, `/metwekpeida`. Same values as the worker where the worker renders the page.
- [ ] `index.html` keeps its `data-rh` defaults and gets no hard-coded canonical or `og:url`.
- [ ] `HelmetProvider` stays at the root; pages still render their tags when loaded directly (not only after
      client-side navigation).
- [ ] Not-found pages keep `noindex` (the global one, and add it where missing); unknown paths are 404 from the shell
      since SEO S4b, and a new route needs its `/app-shell 200` rewrite in `public/_redirects` (the worker test fails
      without it; `/admin/reports`, `/admin/badges` and `/admin/frames` have none on purpose and answer 404). Before that they were 200, and the `noindex` tag was all that kept them out of the index.
- [ ] `lang="ar" dir="rtl"` on `<html>`.

How to check

```bash
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --compare scripts/seo-check/baseline-2026-12-13.json
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --base https://<preview-host> --ua chrome --out /tmp/preview.json
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --base http://127.0.0.1:8787 --ua googlebot \
  --compare scripts/seo-check/baseline-2026-12-13.json   # the worker under wrangler dev (cloudflare-worker/DEPLOYMENT.md)
cd cloudflare-worker && npm test                        # the worker, public/_headers and public/_redirects
```

The differences the 2026-12 crawler fixes cause on purpose are listed in `scripts/seo-check/README.md`.

The first must report no regression after the redesign ships (novel and chapter pages change when authors edit them:
read those before treating them as bugs). Then check the app's own tags in a browser on the pages listed above, as
`CLAUDE.md` asks.

## SEO problems noticed

Found by the 2026-12-13 baseline. Items 1 to 8 were handled the same day (status in each item); the rest are for a later
improvement phase.

1. **http on www answers 200 to crawlers.** `http://www.sardnovels.com/` and other worker routes (e.g.
   `http://www.sardnovels.com/genre/fantasy`) render the crawler page over http instead of redirecting; people get a
   301. The canonical points to https, so the damage is small. **Fixed in the worker**: a 301 to https for everyone
   when `url.protocol === 'http:'`, after the legacy redirects (`tests/https-and-not-found.mjs`).
2. **Two-hop redirect** from `http://sardnovels.com/` (http -> https on the bare host -> www). One 301 straight to
   `https://www.sardnovels.com/` is better. **A zone setting**: the exact Redirect Rule is in `cloudflare-settings.md`
   (owner).
3. **Indexable pages with no crawler HTML.** `/leaderboard` is in the sitemap and linked from every crawler page, but
   crawlers get the empty shell (default title, no canonical, no content); the same for `/help`, `/help/article/*`,
   `/delete-account`, `/authorsbenefits`, `/earnings`, `/metwekpeida`, `/contests/*`. They depend on Google rendering
   JavaScript. Either render them in the worker or drop `/leaderboard` from the sitemap. **Decided per page**
   (`indexing-decisions.md`): `/delete-account` is now a worker page; `/leaderboard` (out of the sitemap), `/help`,
   `/contests/*`, `/metwekpeida` are `noindex`; `/authorsbenefits` and `/earnings` are worker pages since SEO S7, once
   their texts could be shared with the worker.
4. **Home with any query string** (`/?utm_source=...`, `/?ref=...`) misses the worker's exact `/` route, so crawlers
   get the shell without a canonical. **Fixed with a header**: `public/_headers` sends `Link: <https://www.sardnovels.com/>;
   rel="canonical"` for `/` whatever the query (a route can't match it without the whole site; optional zone rule in
   `cloudflare-settings.md`).
5. **Soft 404s.** Unknown paths answer 200 with the shell; `noindex` appears only after JavaScript. The app's
   "novel not found" view (`NotFoundPage` in `src/pages/novel/page.jsx`) sets no `noindex` at all (crawlers get the
   worker's real 404, but anything that bypasses the worker does not). **Worker side fixed**: malformed slugs (API
   400, invalid percent-encoding) and non-GUID chapter ids are now 404 too; missing novels, chapters, members, genres
   and wikis already were. The app side (noindex on the novel-not-found view, a real 404 status for unknown paths) is a
   plan in `spa-followups.md`.
6. **Auth and private pages are indexable**: `/login`, `/register`, `/forgot-password`, `/change-password`, `/auth/*`,
   `/settings`, `/notifications`, `/dashboard/*`, `/novel/{slug}/leaderboard` set no tags, so they inherit
   `index.html`'s `robots index, follow` and default title; `/login` and `/register` do appear in search results.
   Give them `noindex` (and their own titles). **Fixed with headers**: `X-Robots-Tag: noindex` from `public/_headers`
   (titles: `spa-followups.md`).
7. **`/explore`** has no route (the app shows "page not found" with 200) but still appears in search results: 301 it
   to `/` or `/search`. **Fixed**: `/explore` and `/explore/` -> 301 `/search` (the catalogue with filters) in
   `public/_redirects`, query kept.
8. **App and worker disagree on some tags.** Novel title: app «{title} - سرد | منصة الروايات العربية», worker «{title} -
   سرد». Chapter JSON-LD: app `Article`, worker `Chapter`. Wiki titles: app «موسوعة الرواية: {names} | سرد», worker
   «موسوعة رواية {novel} | سرد»; entries likewise. Novel and chapter canonicals in the app come from the URL's
   parameters (an upper-case chapter id stays upper-case) while the worker uses the API's slug and the lower-case id. Move these to shared helpers as genre and profile already are. **Listed for the redesign** in
   `spa-followups.md` (full table).
9. **Weak chapter descriptions** (handled in batch 2: `chapterDescription`): the first 160 characters of the chapter, which can be an author's note, hashtags
   or an announcement rather than the story (seen on chapters in the baseline crawl). A description built from the novel and chapter title plus the opening
   sentence would read better in results.
10. **Novel titles** (handled in batch 2: `novelTitle`, with «رواية» and no writer; og:title is the name only) are only «{title} - سرد»: no «رواية», no author, though the og:title has the author. Worth testing
    «رواية {title} - {author} | سرد».
11. **Trailing-slash duplicates** answer 200 with a canonical instead of a 301 (novels, chapters, genres, profiles,
    wikis, legal pages, `/android`). **Fixed in batch 3**: one 301 to the address without the slash.
12. **The Android page** (decided in batch 2: no `SoftwareApplication` until the page shows a real rating, which Google requires) has only `BreadcrumbList`; a `MobileApplication` (`SoftwareApplication`) block would describe
    the app. The landing page `/about` has no JSON-LD. **Fixed in SEO S5**: `AboutPage`.
13. **robots.txt** is now two files merged by Cloudflare: its managed block (an extra `User-agent: *` group with
    `Content-Signal`) before the site's rules. Google merges groups for the same agent, so the rules still apply, but
    the source of truth is split; `Crawl-delay` is ignored by Google.
14. **Edge cache time differs from the worker's**: the home page was served with `Cache-Control: public,
    max-age=14400` while the worker sets 3600 (a Cloudflare cache rule or Browser Cache TTL overrides it).
15. **The genre page in the app** sets `twitter:card summary` and no `og:image` (the worker sends
    `summary_large_image` and the default image).
16. **Chapters dominate the sitemap** (about 90% of its URLs); watch Search Console's Pages report for chapters in
    "Crawled - currently not indexed".
