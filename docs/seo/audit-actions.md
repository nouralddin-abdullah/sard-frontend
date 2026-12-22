# SEO audit actions (2026-12-13)

This is the action list from the SEO audit of www.sardnovels.com run on 2026-12-13 with the claude-seo workflow. It
gives only the actions, the public URLs that show each problem, and where each fix lives.

The full audit, with traffic data, is kept privately. This file has no search-performance numbers or queries.

Related documents in this folder:

- `worker-and-routes.md`: how the SEO worker and the routes work;
- `indexing-decisions.md`: which pages are indexed;
- `spa-followups.md`: app-side follow-ups already planned;
- `cloudflare-settings.md`: zone settings.

**What already works.** The crawler fixes of 2026-12-13 are live and working: one-hop redirects, http to https, 404
for bad slugs, `noindex` headers, self-canonicals, valid JSON-LD on every page type, and a sitemap with real
`lastmod` dates.

**Scores (claude-seo weighting):**

| Area | Score |
| --- | ---: |
| Technical | 74 |
| Content | 52 |
| On-page | 60 |
| Schema | 72 |
| Performance | 58 |
| AI search | 40 |
| Images | 75 |
| **Overall** | **61/100** |

**Where each fix lives:**

- **worker:** `cloudflare-worker/seo-worker.js`;
- **shared helper:** `src/utils/seo.js`, imported by the worker and the app;
- **SPA:** the React app, part of the redesign;
- **backend:** the Sareed-novels-backend API;
- **content:** moderation, copy, outreach;
- **Cloudflare:** zone settings.

**Order:**

- Ship **P1-2 before any novel is renamed**, including renames meant to clean titles for SEO.
- ~~Title cleanup is a display-level change (P1-3), never a change to the stored title or slug.~~ Dropped on
  2026-12-21: names are shown as typed (`indexing-decisions.md`).

## Status (batch 2, 2026-12-13; live once the worker is deployed)

| Item | Done | Still open |
| --- | --- | --- |
| P1-2 | Worker: an old slug (and its chapters) is one 301 to the current page for crawlers, found by the slug's id prefix (`worker-and-routes.md`) | People: the app's lookup (`spa-followups.md` §5a); optionally a backend prefix endpoint |
| P1-3 | `novelTitle` / `novelDescription` in `src/utils/seo.js`, used by the worker (the title clean-up that came with them was removed on 2026-12-21: names are shown as typed); «كاملة» when the status or the author's title says complete; «قراءة وتحميل» in the title; no writer in titles, descriptions or the answer (people search the novel's name, and the account shown is often the uploader); the download question and answer on the page, a status line | The app's novel page (§5b) |
| P2-1 | AI search and answer crawlers in `CRAWLER`; `public/llms.txt` rewritten | The Cloudflare rule for PerplexityBot (`cloudflare-settings.md` §3, the lead applies it) |
| P2-2 | `chapterDescription` (author's notes skipped) | Novel-first chapter titles (not changed); the app (§5c) |
| P2-3 | `noindex, follow` for novels without chapters and chapters under 50 letters (`indexing-decisions.md`) | Thin chapters out of the sitemap (backend); the profile rule |
| P2-5 | Genre titles, descriptions and intros (`src/content/genre-pages.js`), shared with the app's titles | Longer intros with novel links, cover thumbnails, the app's intro and tags (§5d) |
| P2-6 | «روايات أخرى نشرها {account}» and «روايات مشابهة» on the worker's novel pages; chapter prev/next already existed | «اقرأ أيضاً» on chapter pages; the app (§5b) |
| P2-7 | `Organization` (logo, `sameAs` the Google Play listing) on `/` | `SoftwareApplication` on `/android` once the page shows a real rating (without one Search Console reports an invalid app item); official social accounts once the site links them; the «عن سرد» page; the app (§5e) |

## Status (batch 3, 2026-12-13; live once the worker is deployed and `main` is on Pages)

| Item | Done | Still open |
| --- | --- | --- |
| P3-6 | One 301 to the address without the slash for every worker page with a trailing slash (genres, novels, chapters, profiles, wikis, legal pages, `/android`, `/delete-account`), query kept, http included; crawlers go straight to a renamed novel's current slug or get the 404 (`worker-and-routes.md`) | Nothing |
| P3-11 | Covers as `<img>` (alt «غلاف رواية {title}», 160×240, the 320 px file) in the home, landing and genre lists; an `image:image` entry with the cover for every novel in `/sitemap.xml` (validated against the sitemap and image-sitemap schemas) | Covers from a custom domain instead of `r2.dev` (P2-4, Cloudflare) |
| P3-12 | `Book.publisher` (the home page's `Organization` by `@id`) and `Book.isAccessibleForFree`; `Chapter.dateModified` from the API's `updatedAt`; every JSON-LD block checked against schema.org's types and properties (`cloudflare-worker/tests/structured-data.mjs`) | The public chapter API sends no `updatedAt` yet (backend change in `indexing-decisions.md`); `BookSeries` needs a series field |
| P3-4 | Near-duplicate novels found from the cached novel list: copies with the kept novel's chapters get `noindex, follow` and a canonical to it (their chapters to its chapters), near-empty copies `noindex, follow`; both out of the sitemap and out of the links between novels. Pairs and decisions: `indexing-decisions.md` | Merging or retiring copies (content, with the authors) |
| P3-10 | `public/robots.txt` disallows PetalBot and Baiduspider, as Cloudflare's managed block already does live; the worker no longer renders for them (`indexing-decisions.md`) | Petal Search, if wanted: the owner's change in Cloudflare (`cloudflare-settings.md` §5) |
| P2-5 | Genre intros of three or four sentences; «أحدث روايات …» on genre pages links the genre's six newest novels with chapters that the page doesn't list already, with covers | The app's genre page (`spa-followups.md` §5d) |
| P2-3 | (unchanged) | Thin chapters out of the sitemap: the exact backend change is in `indexing-decisions.md` (the worker can't tell from the sitemap data) |

## Status (SEO S5, 2026-12-15; live once the worker is deployed and `main` is on Pages)

| Item | Done | Still open |
| --- | --- | --- |
| P2-2 | Chapter title tags «{chapter} - {novel} \| سرد», the worker and the app's reader alike (the novel's title as typed since 2026-12-21; cleaned before). `chapterDescription` judges notes line by line (`chapterTexts` keeps a paragraph's `<br>` as a line break; a short paragraph that is a note as a whole stays one), with the prayer and Quran openers («صلوا على النبي», «الصلاة على النبي», «صل عليه», ﷺ, ۞, ﴿ ﴾), accounts and «انستگرام»/«انستجرام», hashtags, bylines, voting requests and a line repeating the chapter's title; an epigraph between two notes gives way to the story after them (`cloudflare-worker/tests/chapter-notes.mjs`, fixtures from seven live chapters) | Novel-first chapter titles (a separate test, so each CTR effect can be read) |
| P1-3 extra | Novel descriptions: `summaryText` strips Markdown headings, emphasis, list markers and hashtag tag lists from summaries | «آخر تحديث: …» on the novel page (UI; left for later) |
| P2-5 | Worker genre pages, first page: «روايات {genre} مكتملة على سرد» (up to 8, most-read first: status Completed from `/api/genre/{slug}/novels?IsCompleted=true`, plus this page's novels that say «مكتملة» in the title) and a sentence naming the genre's three most-read novels with links (`genreMostReadSentence`), built at render time | The same blocks in the app's genre page (`spa-followups.md` §5d) |
| P2-6 | «روايات أخرى نشرها {account}» lists every other novel of the account (up to 24); a deterministic fill adds a novel the usual picks leave under three links to the «روايات مشابهة» of pages of its genres (at most two more on a page), so every novel with chapters has at least three links from other novels' pages where novels of its genres exist; chapter pages link three of the account's novels and three similar ones (from the cached novel list, no extra API call) | The reader's block in the app; series links (the owner's series field) |
| P3-11 | Crawler `<img>` (lists and the novel page), `Book.image` (shared helper: the app's too) and the sitemap's `image:loc` use `https://www.sardnovels.com/cdn/covers/…` for standard covers; legacy covers keep their bucket URL; og:image stays `/api/og/novel/{slug}` | Nothing |
| P2-3, P3-5 | Profiles (`isIndexableProfile`, worker and app): `noindex, follow` when none of the member's public novels has a published chapter and the bio says nothing; a bio is the description only from 20 letters on, else an author's profile lists their novels; `/profile/sardnovels-official` is the home page's `Organization` (same `@id`) | Pen names, real bios, `sameAs` (the members); decorative Unicode in display names |
| P2-7 | «عن سرد» in every crawler page's footer; `AboutPage` JSON-LD (about the home page's `Organization`) on `/about` in the worker and the app; since 2026-12-22 «ما هو سرد؟» on `/about`, the owner's words on what Sard is and who runs it, with the page's own title and description (`src/content/about-page.js`, the app and the worker) | Nothing |
| P2-1 | (llms.txt novel list skipped: it needs a new worker route and a cached API call for a file no major AI search engine is known to read) | The list, if wanted later |

## P1 (next 1 to 2 weeks)

### P1-1. Content moderation item

Kept in the private audit; the owner decides.

### P1-2. Redirect renamed novels (301 from the old slug)

**Evidence:** these URLs answer 404 today:

- `/novel/5a837-العالم-المظلم` (the novel is now `/novel/5a837-ثورة-في-العالم-المظلم`) and its chapters;
- `/novel/5f086-كريزي-لاي-لاند` and four other old slugs of `/novel/5f086-كريزي-لاند`;
- `/novel/8bbc9-يا-ليلة-اعيد`;
- `/novel/833d0-حين-يCمعنا-القدر`.

Cause: a rename writes a new slug, the API looks slugs up by exact match, and there is no slug history.

Many titles carry a status («قيد التعديل», «جاري تعديل السرد», «مكتملة») that authors will edit. Each such edit
breaks the novel's URL and all its chapter URLs.

**Where the fix lives**

- Backend: a slug history table, or resolve the 5-hex id prefix to the current slug.
- Worker: a 301 to the current novel or chapter URL.
- SPA: a client-side replace.

**How to verify:** a Googlebot curl of an old slug gives one 301 to the current slug, and the same for a chapter
under the old slug.

### P1-3. Novel title tag and description

**Evidence:** titles look like «شيخ في محراب قلبي ( مكتملة ) - سرد» and «ديجور الهوى/ كاملة - سرد»:

- status noise inside the title;
- no «رواية»;
- no writer.

The description is the first 160 characters of the summary.

**Change:** a shared `novelTitle()` / `novelDescription()` in `src/utils/seo.js`, used by the worker and the app.

- Title: «رواية {clean title}{ كاملة when completed} - {writer} | سرد», at most about 60 characters.
- Description: «اقرأ رواية {title} بقلم {writer} على سرد: {N} فصلاً، {genre}… {first sentence}».
- Show status, chapter count and the date of the latest chapter on the page.

**Where the fix lives:** worker + shared helper.

**How to verify:** a Googlebot curl of `/novel/af5bc-…` shows the new tags.

### P1-4. Credit the real writer

**Evidence:** `Book.author`, the byline and `og:title` name the uploading account, not the writer named in the
summary:

- novels whose summaries name another writer;
- the classics, e.g. `/novel/50b54-إعلام-الموقعين-عن-رب-العالمين`, credited to the uploader.

**Change**

- A pen-name or original-author field on novels. When it is set, it is used in the byline, the title and
  `Book.author`, and the uploader becomes `contributor`.
- Or move the novels to the writers' own accounts, with their consent.
- Let members set an Arabic display name.

**Where the fix lives:** backend + worker + SPA + content.

**How to verify:** a Googlebot curl shows the writer in the byline, `Book.author` and the title.

## P2 (this month and the redesign)

| # | Action | Evidence (public URLs) | Where | How to verify |
| --- | --- | --- | --- | --- |
| P2-1 | Serve the worker's HTML to AI search crawlers: add `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User` and `DuckAssistBot` to `CRAWLER`. Remove the Cloudflare rule that blocks PerplexityBot. Rewrite `public/llms.txt`: all 10 genres (comedy is missing), `/android`, `/about`, the most-read novels with one-line facts, and no `noindex` pages (`/leaderboard`, `/help` and `/metwekpeida` are listed today) | With those user agents, `/` and `/novel/…` return the 3.6 KB app shell; PerplexityBot gets `403 Your request was blocked.` | worker, Cloudflare (AI Crawl Control), `public/llms.txt` | curl with each user agent shows `X-Rendered-By: Cloudflare-Worker` |
| P2-2 | Chapter descriptions: skip leading author notes (hashtags, voting requests, greetings, emoji-only lines), then «الفصل {n} من رواية {novel} بقلم {writer}: {first story sentence}». Test novel-first chapter titles | `/novel/51091-شهد-حياتي/chapter/d799fd33-bfe4-4dd5-b3a7-7d4f413af8ca`, `/novel/af5bc-…/chapter/a2dfa849-…`, `/novel/08ef5-جنون-العقلاء/chapter/3091d7e5-…` (descriptions are notes, not story) | worker + shared helper | Googlebot curl |
| P2-3 | `noindex, follow`, and leave out of the sitemap, chapters with under about 150 letters of text and novels with no public chapter. A profile is indexable only if it has an indexable novel. The worker and the sitemap use the same rule | Chapter titled «.» with body «..»: `/novel/08ef5-جنون-العقلاء/chapter/2726c960-6fb8-4eb0-9356-7e48cb376f04`. Indexable novels with no chapters: `/novel/77cdf-lord`, `/novel/f5064-the-dead-never-forget`, `/novel/fc73a-نصف-قلب-في-عالم-أخر`, `/novel/3285c-الانانية-خرقاء-` | worker + backend (sitemap query or an `indexable` flag) | Googlebot curl shows `noindex`; the URLs are absent from `/sitemap.xml` |
| P2-4 | Core Web Vitals in the redesign. Field data (whole site, mobile): LCP 3.2 s and INP 201 ms, both "needs improvement"; CLS 0. Serve covers from a custom domain instead of `pub-….r2.dev`; give the above-the-fold cover a preload and `fetchpriority="high"` with `srcset`; split the editor, reader and admin code out of the first bundle; fix long tasks on taps | PageSpeed on `/`, a novel and a chapter; the LCP element on novel pages is the r2.dev cover | SPA, Cloudflare (R2 custom domain) | PageSpeed field data: LCP 2.5 s or less, INP 200 ms or less |
| P2-5 | Genre hubs. Title «روايات {genre} عربية: أحدث وأفضل الروايات للقراءة مجاناً \| سرد». A grammatical description («أفضل الروايات الرومانسية العربية…»). A unique intro of 120 to 200 words in `src/content/`, shared by the worker and the app. Cover thumbnails with alt text. The app's genre page gets `summary_large_image` and an `og:image` | `/genre/fantasy`, `/genre/romance`, … titles are 16 to 22 characters; descriptions are about 80 characters of boilerplate; the intro is one line | worker + shared helper + content + SPA | Googlebot curl |
| P2-6 | Related novels («روايات مشابهة») and the writer's other works («من أعمال الكاتب», series first) on novel pages; «اقرأ أيضاً» on chapter pages | Only 1 of 129 novels is linked from another novel page; chapters link only within their own novel | worker + SPA (+ an optional backend endpoint) | Each novel gets 3 or more links from other novels |
| P2-7 | Brand entity: an `Organization` block with logo and `sameAs` (Google Play listing and official social accounts; confirm the URLs, don't invent them). `SoftwareApplication` on `/android`. A real «عن سرد» page at `/about`: who runs Sard, how writers earn, moderation and copyright, contact. Ask the writers of the big novels to link to their Sard page | Home: `Organization` only nested in `WebSite`, no `sameAs`; `/android`: only `BreadcrumbList`; `/about`: no JSON-LD, repeats the home-page lists | worker + content + off-site | Rich Results Test |
| P2-8 | Move the public-domain classics out of the fiction genres into a «كتب التراث» collection. Credit the historical author, with the uploader as `contributor`. Decide which stay indexable | Books on Islamic jurisprudence listed under `/genre/drama` (`/novel/50b54-…`, `/novel/b35ab-إغاثة-اللهفان`, `/novel/c5faf-…`); `/novel/c1183-كليلة-ودمنة` under fantasy | content + backend + worker | `/genre/drama` lists only fiction |
| P2-9 | Redesign launch safety. The worker's HTML stays the same except for these items. Make the logo «سَرْد» a non-heading: today every app page has two `h1`. Don't launch during a Google core-update rollout, and add a Search Console note with the launch date | App render of `/`, a novel and a genre: two `h1` | SPA, process | `scripts/seo-check` compare passes; one `h1` per page |

## P3 (backlog)

| # | Action | Evidence | Where |
| --- | --- | --- | --- |
| P3-1 | A «ملاحظة/إعلان» chapter type, so announcements and teasers get `noindex, follow` and stay out of the sitemap. Keep the ones that earn search clicks | About 148 of 1,794 chapter titles are «اقتباس», «اعتذار», «تنويه», «مهم», «الرواية الجديدة نزلت» | backend + worker + authoring UI |
| P3-2 | Indexable combination hubs with a quality gate (6 or more novels): completed novels per genre, two-genre combinations, a dialect hub once novels have a dialect field | Only the 10 single-genre pages exist; `?completed=` is a filtered view whose canonical is page 1 | backend + worker + sitemap |
| P3-3 | Honest full-text and offline copy on novel pages: «اقرأها كاملة مجاناً… أو حمّلها للقراءة بدون إنترنت في تطبيق سرد» with the Play link | Novel pages have no app or offline call to action in the crawler HTML | worker + SPA |
| P3-4 | Merge or `noindex` near-duplicate novels | `/novel/594f2-في-عالم-ٱخر-` and `/novel/5d095-في-عالم-ٱخر`; `/novel/c65a4-…`, `/novel/dd93b-…`, `/novel/87106-…` and the English copy `/novel/bcceb-ship-of-thought-pirate`; `/novel/53b92-البجعة-البيضاء` and `/novel/44abb-البجعة-البيضاء` | content (+ 301 via P1-2) |
| P3-5 | Author pages: Arabic pen name, bio, links to the writer's own accounts (`Person.sameAs`), counts. The official account is an `Organization`, not a `Person` | Profiles are about 100 to 150 words; decorative-Unicode names; auto user names `sarduser…`; `/profile/sardnovels-official` is marked `Person` | SPA + worker + backend |
| P3-6 | 301 the trailing-slash variants | `/genre/fantasy/`, `/android/`, `/novel/{slug}/` answer 200 with a canonical | worker |
| P3-7 | A real 404 status for unknown paths (plan in `spa-followups.md` §1b) | `/this-page-does-not-exist`, `/ads.txt`, `/manifest.json`, `/llms-full.txt` answer 200 with the shell | build + `public/_redirects` |
| P3-8 | Add an HSTS header (start with a short `max-age`) | No `Strict-Transport-Security` on responses | Cloudflare |
| P3-9 | IndexNow and Bing Webmaster Tools. Cloudflare Crawler Hints doesn't cover it: it sends no hint for a URL a Worker route serves, which is every page; the backend sends what changed in the sitemap (`indexnow.md`) | Bing gets the worker's HTML; no IndexNow seen | backend + key file + owner (Bing account) |
| P3-10 | Make robots.txt and the worker agree for PetalBot and Baiduspider (blocked in the managed robots block, rendered for by the worker) | `/robots.txt` | Cloudflare managed robots or the worker |
| P3-11 | Image sitemap entries for covers; covers on home and genre crawler pages | Home and genre crawler HTML have no `<img>` | worker |
| P3-12 | Schema details: `publisher` and `isAccessibleForFree` on `Book`, `dateModified` on `Chapter`, `BookSeries` once a series field exists | JSON-LD on novel and chapter pages | worker (+ backend series field) |
| P3-13 | A work-type field chosen by the uploader («رواية» or «كتاب»), with titles, descriptions and the download question following it («كتاب {title}» instead of «رواية {title}»). Uploaders post more than novels, so a fixed list of works would go stale | Classical non-fiction such as «إعلام الموقعين», «البخلاء» or «رحلة ابن بطوطة» is titled «رواية …» | backend + worker + shared helper + authoring UI |

## Re-check after shipping

1. `node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --compare scripts/seo-check/baseline-2026-12-13.json`
   shows no regression. Changes in titles and descriptions are expected.
2. Googlebot curl:
   - an old slug gives one 301;
   - `/novel/af5bc-…` shows the new title and the writer;
   - the «.» chapter is `noindex`;
   - the OAI-SearchBot user agent gets worker HTML.
3. Rich Results Test on a novel, a chapter, a genre page, a profile, `/` and `/android`.
4. PageSpeed field data 28 days after the redesign launch.
