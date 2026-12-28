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
| `/delete-account` | **Worker page**, indexable, in the sitemap | Real, current text (what is deleted, what stays without a name, what is lost) in the app's own strings (`deleteAccount` in `src/locale/ar/account.json`), which the worker imports, so crawler and app never disagree. It answers "how do I delete my Sard account", Google Play links it, and the privacy policy (section 9) links it. |
| `/leaderboard` | **noindex, follow**; removed from the sitemap | A ranking of members by the gifts they sent. On 2026-12-13 the all-time list had one member (`/api/gift/leaderboard/AllTime`: `totalCount` 1). Thin, changes weekly, nobody searches for it, and it ranks members by money spent. Since SEO S7 no crawler page links it: the header's place is worth more to pages search can show. `follow` stays, for the links from elsewhere. |
| `/help`, `/help/article/{id}` | **noindex, follow** (until the help texts are reviewed) | Phase 6A (2026-12-14) removed the 15 links to articles that never existed and the invented view and "helpful" counts; 11 real articles remain. Some article texts still describe features the site doesn't have (the editor's headings and import, web bookmarks, an Instagram link, reading statuses), so the help centre stays out of search until they are corrected. |
| `/contests/im-special`, `/contests/judging-criteria`, `/contests/winning-rules`, `/contests/important-notes` | **noindex, follow** | The only contest ("أنا مميز") ended (status `Completed`, results 2026-02-01) with 0 participants; its picture is on an expiring Discord link. The three rule pages are generic and only make sense next to a running contest. A new contest page can drop the header for its own path while it runs. |
| `/metwekpeida` | **noindex, follow** | An eight-slide in-app tutorial (about 120 words) for authors who already use the wiki; thin as a landing page. The novels' wikis (`/novel/{id}/wikipedia`) are what search should show. |
| `/authorsbenefits`, `/earnings` | **Worker page** (since SEO S7), indexable, in the sitemap | The pages that win authors ("الربح من كتابة الروايات"). Until S7 crawlers got the empty shell, because the texts existed only inside the JSX. They are now plain data in `src/content/authors-benefits-page.js`, `earnings-page.js` and `writer-pages.js`, which the app's pages and the worker both read, so crawler and reader see the same words; the worker leaves out only the sample screens (`src/pages/writers/mocks`: illustrations of the app with their captions) and what only a member sees. Linked from every crawler page's footer and from `public/llms.txt`. The owner approved the copy, the number of writers in it included. |
| `/completed` | **Worker page** (since 2026-12-24), indexable, linked from every footer | «روايات مكتملة»: people search for complete novels as a kind of their own, and only a filter of `/search` (noindex) and a shelf per genre had them. Texts, list and structured data: `src/content/completed-page.js`, for the app and the worker. It lists every complete novel with a published chapter (the owner's decision, 2026-12-24: novels are user-generated content and stay listed unless they are reported). **Open:** the live sitemap comes from the backend and doesn't list the page yet. Until the worker is deployed with its route, crawlers get the app and render its JavaScript. |
| `/search` (`?q=`) | noindex, follow (header added; the app already sets it) | Search result pages; it stays the `SearchAction` target. |
| `/novel/{slug}/supporters`, `/reading-list/{id}`, `/profile/{username}/list/{id}` | noindex, follow (header added; the app already sets it) | As the app decided; the header says it before JavaScript runs. |
| `/profile/{username}/badges` | noindex, follow | What a member has earned: a few pictures with a word under each, nothing people search for. While badges are off it shows the not-found page. |
| `/forgot-password`, `/change-password`, `/auth/*`, `/settings`, `/notifications`, `/library`, `/badges`, `/frames`, `/dashboard/*`, `/novel/create`, `/novel/{slug}/leaderboard`, `/novel/{id}/wikipedia/{entityId}/edit` | **noindex** | Sign-in, account and authoring pages. (`/frames`, the shop of avatar frames, opens for guests too, but it is pictures with a word under each, nothing people search for; while frames are off it shows the not-found page. There is no wallet page: the wallet is a tab of the profile and a dialog.) |
| `/admin/reports`, `/admin/badges`, `/admin/frames` | **404**, as any address that isn't there | No rewrite in `public/_redirects`, so Pages answers it 404 with the app's shell and nothing needs a `noindex` header; `robots.txt` keeps `/admin/` out as before. The app opens there all the same, and shows the not-found page to whoever the API refuses. In no sitemap, linked from nowhere but each other. |
| `/login`, `/register` | **indexable** (lead's decision) | People reach them from brand searches («سرد تسجيل»): 23 clicks in the 90-day baseline. A sign-up page ranking for the brand is useful, and dropping it would lose those clicks. They keep their own title and canonical. |
| `/explore` | **301 to `/search`** (`public/_redirects`) | An old URL from the 2025 static sitemap that never had a page in this app; search engines still list it. `/search` without a query is the catalogue of every novel with genre, status and chapter filters and sorting: the browse page. Not the home page. |
| `/` with a query string | **Canonical `Link` header** (`public/_headers`) | See below. |

Every other public page keeps what it had: the worker renders home, `/about`, genres, profiles, novels, chapters,
wikis, the legal pages, `/android` and, since SEO S7, the two writers' pages; none of them got a `noindex`.

## Profiles (decided 2026-12-15, SEO S5)

| Page | Decision | Why |
| --- | --- | --- |
| `/profile/{username}` of a member without a public novel | **noindex, follow** (unchanged) | Nothing for search to show. |
| `/profile/{username}` of an author none of whose public novels has a published chapter | **noindex, follow**, unless the bio says something (20 letters or more) | The page is a name and a list of novels that are themselves `noindex`. A bio that says something is the one thing such a page could offer. `isIndexableProfile` in `src/utils/seo.js`, used by the worker and the app's profile page; a novel the page didn't read (more than the first page of works) or without a chapter count counts as read, so a real author is never dropped by mistake. Not in the sitemap either way (it lists the authors of novels with chapters). |
| Every other author's profile | indexable (unchanged) | |

The description of a profile is its bio only when the bio says something (`isDescriptiveBio`: 20 letters or more,
emoji and decoration not counted); otherwise an author's profile is described by their novels' titles
(«نورالدين على سرد: …» instead of «١٢ يوم وهختفي»). `/profile/sardnovels-official`, Sard's own account, is marked up as
the home page's `Organization` (same `@id`), not a `Person`.

## Names are shown as typed (decided 2026-12-21, the owner)

A novel's name is its writer's. It is shown exactly as typed, in Google and on the site, for every novel there is and
every one to come: title tags, headings, trails, lists, cover alt texts, share texts, descriptions, structured data. No
filter, word list or clean-up: a status note, emoji, dots, brackets or a leading «رواية» in a name stay. (From SEO batch
2 to 2026-12-21 `displayNovelTitle` took them out of what search engines and some lists showed; it is gone. Don't bring
it back: there will always be a name it doesn't know, or one it breaks.)

- Only our own words around the name adapt. «رواية» isn't added before a name that begins with that word (`novelWord`),
  nor «كاملة» after one that has «مكتملة» or «كاملة» as a word (`novelPhrase`).
- A name is never cut in a title tag. When a novel's doesn't fit in 60 characters, «قراءة وتحميل» goes first, then
  «كاملة», then «رواية»; what is left is the whole name and « | سرد», however long. A chapter's is always whole.
  Meta descriptions are cut at their own length, and a tile in a list shows two lines.
- A title is read, never changed, to tell that a novel is complete (`titleSaysComplete`) and to find one uploaded twice
  (next sections). `cloudflare-worker/tests/names-as-typed.mjs` fails when a file that renders could use the
  comparison's version of a title, and checks awkward names on every kind of page; `tests/visual/names-as-typed.spec.js`
  does in the app.

## Thin novels and chapters (decided 2026-12-13, batch 2)

| Page | Decision | Why |
| --- | --- | --- |
| Novel with no published chapter (`/novel/{slug}`, the chapter list is empty) | **noindex, follow** (worker); the page stays (200) | Nothing to read yet: a search result would lead to a summary and no chapters. `/api/seo/sitemap` already leaves these novels out. On 2026-12-13: 27 of 156 public novels. |
| Chapter with fewer than 50 letters and digits in all its paragraphs (`CHAPTER_MIN_LETTERS`, `isThinChapter` in `src/utils/seo.js`) | **noindex, follow** (worker); the page stays (200) | Essentially no text: a chapter titled «.» whose body is «..», an empty test post, a part's title page («الجزء الأول» with one word), a one-line dedication. On 2026-12-13 that is nine chapters. Every paragraph kind counts (text, centered, quoted, picture captions), so books whose chapters are one long centered paragraph are not caught. Locked chapters keep their page and index status, and their place in the sitemap: their text is behind the lock, not missing. Since SEO S7 each has a description of its own (`chapterDescription`: the chapter, the novel, that it is in early access) instead of the novel's summary, which every locked chapter shared with the novel's page. |
| Short announcements, apologies, teasers («الرواية الجديدة نزلت», «اعتذار», «اقتباس») | **unchanged** (indexable) | Some earn search clicks; a 150-letter threshold (the wiki's) would have noindexed one with clicks. They wait for a chapter type for announcements (P3-1 in `audit-actions.md`). |

Thin chapters are still listed in `/sitemap.xml` (noindex pages in a sitemap only make Search Console report them).
The worker can't leave them out itself: `/api/seo/sitemap` gives each chapter as `{ id, lastModified }` only, and
reading every chapter's text would cost one API call per chapter, far past the worker's subrequest limit. **Backend
change (checked again in batch 3, still needed):** in `GetSitemapEntriesAsync`
(`Infrastructure/Repositories/NovelsRepository.cs`), leave out of each novel's `Chapters` the published chapters that
the worker marks `noindex` as thin:

- not locked by early access for a reader who isn't signed in (a locked chapter's page stays indexable: its text is
  behind the lock, not missing);
- and fewer than 50 letters and digits (`char.IsLetterOrDigit`) in the text readers see: the `Content` of its text,
  center and quote paragraphs with the tags stripped and character references decoded, plus image captions; a break
  counts nothing. That is `isThinChapter(chapterTexts(paragraphs))` with `CHAPTER_MIN_LETTERS` = 50 in
  `src/utils/seo.js`. Put the rule in a `Domain/Seo/ChapterPages.cs` (`MinLetters = 50`), as `WikiPages` holds the
  wiki rule, with a note to keep the two in step.
- Only chapters with `WordsCount` under 50 (or null) can be thin, since every counted word has a letter or digit, so
  only their paragraphs need loading.
- Keep the novel itself, its `LastModified` and the `n.Chapters.Count > 0` filter on all its published chapters: a
  novel whose chapters are all thin keeps its (indexable) page in the sitemap.

The sitemap then drops them with no worker change. The worker's novel list counts chapters from the same response,
so such chapters also stop counting for the near-duplicate rule and the links between novels (as they should).

## Near-duplicate novels (decided 2026-12-13, SEO batch 3, P3-4)

Some works were uploaded more than once. Nothing is deleted, merged or redirected: the owner and the authors decide
that (moderation, or a 301 once the backend can retire a slug). The worker only keeps the copies from competing in
search (`cloudflare-worker/near-duplicates.js`, decided when its novel list is built, so a page costs no extra API
call):

- Two novels are copies when their titles match once normalized (`novelTitleKey`: letters and digits only, by
  `normalizeArabic`; spaces, punctuation, emoji, a leading «رواية» and a status in the title don't count). The
  function that sets those aside, `titleForMatchingOnly`, is private to that file and never shown to anyone (below);
  the backend compares titles the same way, so a change to it is made in both.
- The copy with the most published chapters stays indexable; on a tie, the oldest.
- Another copy gets **a canonical to the kept novel** (no `noindex`: Google advises against combining the two) only when it really is the same content:
  the same account, and every one of its published chapters matches a chapter of the kept novel by title (the words
  after the last colon, so a renamed heading still matches). Its chapters then get a canonical
  to the matching chapter. The copy and those chapters leave the sitemap.
- Otherwise a copy with one published chapter or none, and fewer than the kept one, is near-empty: `noindex, follow`,
  its own canonical, out of the sitemap; its chapter keeps its page as it is (it is its own text). A copy without
  chapters was `noindex` already (above).
- A copy with more chapters of its own, or another account's novel that shares the title, is another work: unchanged.
- Copies aren't linked from other novel pages («روايات أخرى نشرها …», «روايات مشابهة») or from the genre pages'
  newest novels.

Pairs found on 2026-12-13 (all 156 public novels) and what the rule does with them, checked with the worker under
`wrangler dev` against the live API:

| Title | Novels (published chapters) | Decision |
| --- | --- | --- |
| «في عالم ٱخر» | `/novel/594f2-في-عالم-ٱخر-` (2), `/novel/5d095-في-عالم-ٱخر` (1, the older), same account | **594f2 kept.** 5d095 is near-empty: its one chapter («نبدٱ من جديد», one short paragraph) is not one of 594f2's, so it is not the same content: `noindex, follow` and its own canonical. Its novel page (same summary as 594f2) leaves the sitemap; its chapter stays. |
| «ملحمة سفينة الفكر وحقيقة فلسطين» | `/novel/c65a4-ملحمة-سفينة-الفكر-وحقيقة-فلسطين` (3), `/novel/87106-ملحمة-سفينة-الفكر-و-حقيقة-فلسطين-🇵🇸` (2, the older), same account | **c65a4 kept.** 87106's two chapters are c65a4's first two under renamed headings («الجزء الرابع الفصل الأول: ما وراء الأفق» / «افتتاحية الجزء الرابع و الفصل الأول: ما وراء الأفق»), with the same text (c65a4's first chapter adds an opening): 87106 gets a canonical to c65a4, and each of its chapters a canonical to c65a4's matching chapter (no `noindex`); all three leave the sitemap. |
| «منزل الجبل» | `/novel/7684d-منزل-الجبل` (42), `/novel/83e79-منزل-الجبل` (0, the older) | 7684d kept. 83e79 has no chapter: `noindex` and out of the sitemap already; no canonical (nothing in common to point at). |
| «البجعة البيضاء» | `/novel/44abb-البجعة-البيضاء` (1), `/novel/53b92-البجعة-البيضاء` (0) | 44abb kept; 53b92 has no chapter: unchanged (`noindex` already). |
| «بين الماضي والحاضر» | `/novel/b98c8-بين-الماضي-والحاضر` (0), `/novel/d192a-بين-الماضي-والحاضر` (0) | Both empty: both `noindex` already; nothing to keep. |
| «الرسالة الأخيرة» | `/novel/c9926-…`, `/novel/96a1e-…`, `/novel/e2336-…` (0 each) | All empty: `noindex` already. |

The audit also grouped these with the «سفينة الفكر» pair; their titles differ, so the worker doesn't treat them as
copies, and looking at them confirms they aren't:

- `/novel/dd93b-ملحمة-سفينة-الفكر-وحرية-فلسطين-🇵🇸` is another part of the series (its chapters are «الجزء الثاني …»), not a
  copy: unchanged.
- `/novel/bcceb-ship-of-thought-pirate` is an English version (one chapter). Another language is not a duplicate page;
  whether English uploads belong on the Arabic-only site is the owner's call (content), not the worker's.

Note for the lead: Google advises a canonical rather than `noindex` to choose between duplicates within a site. The
copies with the same chapters carry both, as decided; if Search Console ever reports the kept novel as excluded,
drop the `noindex` on those copies and keep the canonical.

## PetalBot and Baiduspider (decided 2026-12-13, SEO batch 3, P3-10)

| Crawler | Decision | Why |
| --- | --- | --- |
| PetalBot (Petal Search), Baiduspider | **Kept out**: `Disallow: /` in `public/robots.txt`, and the worker renders no page for them (removed from `CRAWLER`; they would get the app's shell) | The live `/robots.txt` (fetched 2026-12-13) starts with Cloudflare's managed block, which disallows both (`User-agent: PetalBot` / `Baiduspider`, `Disallow: /`, listed among its training crawlers) before the site's own rules; crawlers obey that group, so the worker's pages for them were never fetched by a crawler that follows robots.txt. The edge doesn't block them (a GET with their user agents got the worker's page), so robots.txt is the only thing keeping them out. Cloudflare settings stay as they are (not changed here). Now the site's own file and the worker say the same as the managed block, and keep saying it if the managed block is turned off. |

To let Petal Search in later (Huawei phones without Google; the owner's decision): allow PetalBot in Cloudflare (AI
Crawl Control, `cloudflare-settings.md` §5), delete its group from `public/robots.txt`, and add `petalbot` back to
`CRAWLER` in `cloudflare-worker/seo-worker.js`. All three, or the two files disagree again.

## Trailing slashes (SEO batch 3, P3-6)

A page the worker renders, asked for with a trailing slash (`/genre/fantasy/`, `/android/`, `/novel/{slug}/`, a
chapter, a profile, the wikis, the legal pages, `/delete-account/`), is one 301 to its address without the slash, query
kept, for everyone, http included. Crawlers get the hop straight to where the page really is: a renamed novel's old
slug with a slash goes to the current slug, a page that doesn't exist answers 404. `/home/` and `/about/` keep their own
301. App-only pages under those paths (`/novel/{slug}/leaderboard/`, ...) are not touched.

## Chapter dates (SEO batch 3, P3-12)

`Chapter.dateModified` is set from the chapter's `updatedAt` when the API sends one, never earlier than when the chapter
came out. Today the public chapter API has none (`ChapterSingleReaderDTO` and the chapter list's `ChaptersDTO` carry
`publishedAt` only), so the block has no `dateModified` yet. **Backend change:** add `UpdatedAt` from
`Chapter.UpdatedAt` (UTC, sent with "Z" like `PublishedAt`) to `ChapterSingleReaderDTO` (`GET
/api/novel/{novelId}/chapter/{chapterId}`); the worker then uses it with no change. (`Chapter.UpdatedAt` also moves
with a change of status; a time of the last change to the title or text, next to `Revision`, would be more exact.)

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
- A genre's list keeps the novels without a published chapter (the owner's decision); since SEO S7 the sentence above it
  that names the most read ones passes them over, as there is nothing in them to read.
- `/novel/create` stays a worker 404 for crawlers (it is looked up as a novel slug); people get the app.
