# Which pages search engines should index (decided 2026-12-13)

The 2026-12-13 baseline (`scripts/seo-check/baseline-2026-12-13.json`) found public pages that crawlers get as the empty
app shell: default title, `robots index, follow`, no canonical, no content (the real tags appear only after JavaScript).
For each one: either it is worth indexing, and the SEO worker renders a real page for crawlers, or it is not, and it is
`noindex` and stays out of the sitemap. Private, account and sign-in pages are `noindex` too. The noindex is an
`X-Robots-Tag` header from `public/_headers` (Cloudflare Pages); the worker's own pages set theirs in their HTML and
header. `cloudflare-worker/tests/pages-headers-and-redirects.mjs` checks every route in `src/utils/routes.jsx` against
the lists below, so a new route fails the test until it gets a decision here.

How to read the table: "Worker page" = the worker renders it for crawlers (route in `cloudflare-worker/wrangler.toml`);
"noindex" = `public/_headers`; "app" = crawlers get the shell and Google renders the JavaScript.

| Page | Decision | Why |
| --- | --- | --- |
| `/delete-account` | **Worker page**, indexable, in the sitemap | Real, current text (what is deleted, what stays without a name, what is lost) in the app's own strings (`deleteAccount` in `src/locale/ar/translation.json`), which the worker imports, so crawler and app never disagree. It answers "how do I delete my Sard account", Google Play links it, and the privacy policy (section 9) links it. |
| `/leaderboard` | **noindex, follow**; removed from the sitemap | A ranking of members by the gifts they sent. On 2026-12-13 the all-time list had one member (`/api/gift/leaderboard/AllTime`: `totalCount` 1). Thin, changes weekly, nobody searches for it, and it ranks members by money spent. It stays linked from the crawler header (the app's own navigation); `follow` lets crawlers go on to the profiles. |
| `/help`, `/help/article/{id}` | **noindex, follow** (until the help centre is reviewed) | The help centre lists 26 articles of which 11 exist (the other 15 open «المقال غير موجود»), every article shows an invented view count ("15.2K") and random "helpful" numbers, and some text describes what the product doesn't have (an Instagram link on profiles, a listed two-factor authentication article). `wallet/recharge-points.md` also repeats the top-up payment destinations (phone number, InstaPay handle, e-mail) that the top-up dialog shows signed-in members; in search results they would outlive any change to them. When the help centre is current, the worker can render it from `src/docs/*.md` like the legal pages (plan in `spa-followups.md`), and the header comes off. |
| `/contests/im-special`, `/contests/judging-criteria`, `/contests/winning-rules`, `/contests/important-notes` | **noindex, follow** | The only contest ("أنا مميز") ended (status `Completed`, results 2026-02-01) with 0 participants; its picture is on an expiring Discord link. The three rule pages are generic and only make sense next to a running contest. A new contest page can drop the header for its own path while it runs. |
| `/metwekpeida` | **noindex, follow** | An eight-slide in-app tutorial (about 120 words) for authors who already use the wiki; thin as a landing page. The novels' wikis (`/novel/{id}/wikipedia`) are what search should show. |
| `/authorsbenefits`, `/earnings` | **Indexable, app** (no worker page yet) | Worth indexing: they are the pages that win authors ("الربح من كتابة الروايات"). But their text exists only inside the JSX (`src/pages/authorsbenefits/page.jsx`, `src/pages/earnings/page.jsx`) that the redesign is rewriting now, and `src/` is off limits here. A copy in the worker would drift from what readers see (cloaking risk), and a thinner crawler page would replace the full page Google renders today. They keep their app tags (title, description, canonical via Helmet). Follow-up: move their texts into `src/content/` modules, then the worker renders them (`spa-followups.md`). |
| `/search` (`?q=`) | noindex, follow (header added; the app already sets it) | Search result pages; it stays the `SearchAction` target. |
| `/novel/{slug}/supporters`, `/reading-list/{id}`, `/profile/{username}/list/{id}` | noindex, follow (header added; the app already sets it) | As the app decided; the header says it before JavaScript runs. |
| `/forgot-password`, `/change-password`, `/auth/*`, `/settings`, `/notifications`, `/library`, `/dashboard/*`, `/novel/create`, `/novel/{slug}/leaderboard`, `/novel/{id}/wikipedia/{entityId}/edit` | **noindex** | Sign-in, account and authoring pages. (There is no wallet page: the wallet is a tab of the profile and a dialog.) |
| `/login`, `/register` | **indexable** (lead's decision) | People reach them from brand searches («سرد تسجيل»): 23 clicks in the 90-day baseline. A sign-up page ranking for the brand is useful, and dropping it would lose those clicks. They keep their own title and canonical. |
| `/explore` | **301 to `/search`** (`public/_redirects`) | An old URL from the 2025 static sitemap that never had a page in this app; search engines still list it. `/search` without a query is the catalogue of every novel with genre, status and chapter filters and sorting: the browse page. Not the home page. |
| `/` with a query string | **Canonical `Link` header** (`public/_headers`) | See below. |

Every other public page keeps what it had: the worker renders home, `/about`, genres, profiles, novels, chapters,
wikis, the legal pages and `/android`; none of them got a `noindex`.

## Thin novels and chapters (decided 2026-12-13, batch 2)

| Page | Decision | Why |
| --- | --- | --- |
| Novel with no published chapter (`/novel/{slug}`, the chapter list is empty) | **noindex, follow** (worker); the page stays (200) | Nothing to read yet: a search result would lead to a summary and no chapters. `/api/seo/sitemap` already leaves these novels out. On 2026-12-13: 27 of 156 public novels. |
| Chapter with fewer than 50 letters and digits in all its paragraphs (`CHAPTER_MIN_LETTERS`, `isThinChapter` in `src/utils/seo.js`) | **noindex, follow** (worker); the page stays (200) | Essentially no text: a chapter titled «.» whose body is «..», an empty test post, a part's title page («الجزء الأول» with one word), a one-line dedication. On 2026-12-13 that is nine chapters. Every paragraph kind counts (text, centered, quoted, picture captions), so books whose chapters are one long centered paragraph are not caught. Locked chapters keep their page and index status: their text is behind the lock, not missing. |
| Short announcements, apologies, teasers («الرواية الجديدة نزلت», «اعتذار», «اقتباس») | **unchanged** (indexable) | Some earn search clicks; a 150-letter threshold (the wiki's) would have noindexed one with clicks. They wait for a chapter type for announcements (P3-1 in `audit-actions.md`). |

Thin chapters are still listed in `/sitemap.xml` (noindex pages in a sitemap only make Search Console report them):
`/api/seo/sitemap` gives chapter ids without their text, and reading every chapter would exceed the worker's
subrequest limit. Backend follow-up: let `GetSitemapEntriesAsync` (Infrastructure/Repositories/NovelsRepository.cs)
leave out chapters with fewer than 50 letters and digits in their paragraphs (the same count as `isThinChapter`),
then the sitemap drops them with no worker change.

## Why "/?utm_source=..." gets a header, not the worker's page

A Workers route pattern can't contain a query string, and pattern matching considers the whole URL including the query,
so `www.sardnovels.com/` matches `/` only; the one pattern that matches `/?anything` is `www.sardnovels.com/*`, which
sends every request on the site (assets included) through the worker. That is a cost and a risk out of proportion to the
problem, so the worker stays off it. Instead `public/_headers` sends `Link: <https://www.sardnovels.com/>;
rel="canonical"` with the home page's shell; Pages matches `_headers` on the path, so this covers `/` with any query
string (checked with `wrangler pages dev`) and no other path. The app's home page sets the same canonical once
JavaScript runs, so the two never disagree. For a crawler page on `/?...` as well, see `cloudflare-settings.md`
(optional).

## Not changed on purpose

- `robots.txt`: no new `Disallow`. A crawler has to fetch a page to see its `noindex`; blocking it would leave the URL
  indexable from links alone.
- The crawler header still links `/leaderboard` (byte-for-byte the same HTML on every other page).
- `/novel/create` stays a worker 404 for crawlers (it is looked up as a novel slug); people get the app.
