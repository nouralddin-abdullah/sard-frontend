# Page inventory and rewrite plan

This document lists every route the web app has today, what each one depends on, what is dead, and how the UI/UX refactor is
split into phases. Visual and component rules are in `web-design-system.md` (same folder). This file uses its section
numbers (`DS §n`).

The routes come from `src/utils/routes.jsx`, which `AppRouter.jsx` maps inside `PageErrorBoundary` and `Suspense`. Every
page is a `lazy()` chunk. Line counts are from 2026-12-13.

Legend for the route table:

- **Index.**
  - *sitemap* = listed in the worker's sitemap.
  - *worker* = `cloudflare-worker/seo-worker.js` serves crawler HTML for it.
  - *cond.* = the page switches to `noindex` in some states.
  - *no meta* = the page sets no title or robots of its own and shows the `index.html` defaults (see decision D10).
- **Auth.**
  - *guest* = works signed out.
  - *member* = needs a session. Today most member pages don't redirect; they break or show empty.
  - *protected* = wrapped in `ProtectedRoute`.
- **Size.** S < 250 lines of page and own components, M 250–700, L > 700 or many modals.
- **Layout.** The new shell (DS §12).

---

## 1. Routes

### 1.1 Discovery and reading (highest user and SEO value)

| Path | Page file | What it shows / does | Data hooks | Auth | Index | Layout | Size | Phase |
|---|---|---|---|---|---|---|---|---|
| `/` | `pages/home/page.jsx` (717) | Home: a featured hero («رواية الأسبوع المميزة», an auto-rotating carousel of the top 6 trending), trending and new-arrival rails (Swiper), 3 genre showcases, continue reading | `useGetRankings("Trending", 22)`, `useGetRankings("NewArrivals", 8)`, `useGetGenreRankings` ×3, `useGetReadingHistory(1, 6)`, `useGetLoggedInUser` | guest | sitemap, worker | standard | L | 1A |
| `/novel/:novelSlug` | `pages/novel/page.jsx` (408) | Novel page: hero, about / chapters / reviews tabs, sidebar (gifts, supporters), add to list, gift, share, review, unlock | `useNovelDetails`, `useGetNovelChapters`, `useGetNovelReadingProgress`, `useGetReviews`, `useLikeReview`, `useUnlikeReview`, `useDeleteReview`, `useGetRecentGifts`, `useGetNovelPrivilege`, `useGetLoggedInUser` (+ `useGetNovelRecommendations` in `NovelSidebar`) | guest | sitemap, worker (Helmet + canonical) | standard | L | 1B |
| `/novel/:novelSlug/chapter/:chapterId` | `pages/novel/chapter-reader.jsx` (1257) | Chapter reader: themes, fonts, size, chapter list, paragraph comments, comments panel, follow, unlock, auto-next | `useGetChapterById`, `useGetNovelBySlug`, `useGetNovelChapters`, `useGetNovelPrivilege`, `useTrackReadingProgress`, `useToggleFollow`, `useGetLoggedInUser` | guest | sitemap, worker (Helmet + canonical) | reader | L | 1C |
| `/search` | `pages/search/page.jsx` (714) | Search for novels and users (`?q`), genre filter | `useSearchNovels`, `useSearchUsers`, `useGetGenresList`, `useGetGenreList`, `useGetLoggedInUser` | guest | **noindex, follow** | standard | L | 2A |
| `/genre/:genreSlug` | `pages/genre/GenrePage.jsx` (385) | Novels of a genre; `?page`, `?sorting`, `?completed`. The canonical keeps `?page` only in the default view | `useGetGenreNovels`, `useGetGenresList`, `useGetGenreList` | guest | sitemap, worker; noindex, follow when empty | standard | M | 2A |
| `/leaderboard` | `pages/leaderboard/page.jsx` (160) | Global leaderboard, weekly / all-time | `useGetGlobalLeaderboard` | guest | sitemap | standard | S | 2A |
| `/novel/:novelSlug/supporters` | `pages/novel/supporters.jsx` (205) | Top supporters of a novel (uses Material Symbols) | `useGetTopSupporters`, `useNovelDetails` | guest | noindex, follow | standard | S | 2A |
| `/novel/:novelSlug/leaderboard` | `pages/novel/leaderboard.jsx` (10) | `<Navigate>` to `/supporters`. Leave as is | — | — | redirect | — | S | — |
| `/novel/:novelId/wikipedia` | `pages/novel/wikipedia.jsx` (291) | Novel wiki: categories and entries, create category / entry | `useGetCategories`, `useGetEntities` | guest (create: member) | sitemap, worker, cond. | standard | M | 2B |
| `/novel/:novelId/wikipedia/:entityId` | `pages/novel/entity-details.jsx` (434) | Wiki entry: articles, attributes, gallery, relationships | `useGetEntity` | guest | sitemap, worker, cond. | standard | M | 2B |

### 1.2 Member pages

| Path | Page file | What it shows / does | Data hooks | Auth | Index | Layout | Size | Phase |
|---|---|---|---|---|---|---|---|---|
| `/library` | `pages/profile/LibraryPage.jsx` (16) → `profile/LibraryReadingHistory.jsx` | Reading history and library, continue reading | (in component) | member | noindex | standard | M | 3A |
| `/reading-list/:listId`, `/profile/:username/list/:listId` | `pages/profile/ReadingListPage.jsx` (482) | One reading list: follow / unfollow, edit, delete, remove novel | `useGetReadingListById`, `useFollowReadingList`, `useUnfollowReadingList`, `useDeleteReadingList`, `useRemoveNovelFromReadingList`, `useGetLoggedInUser` | guest | noindex | standard | M | 3A |
| `/notifications` | `pages/notifications/page.jsx` (289) | Notifications, mark read, mark all read, report | `useGetNotifications`, `useMarkNotificationRead`, `useMarkAllNotificationsRead` | member | no meta | standard | M | 3A |
| `/profile/:username` | `pages/profile/page.jsx` (368) | Profile: header, follow / block, badges; route tabs `?tab=about-me \| my-works \| reading-lists \| points`, `?post=` | `useGetUserByUsername`, `useGetUserWorks`, `useGetLoggedInUser` (+ the tabs' own hooks) | guest | worker; cond. (noindex, follow without a public novel) | standard | L | 3B (points: 3C) |
| `/badges` | `pages/badges/page.jsx` | Her badges: what is beside her name, all there are with what is missing, one in a sheet, choosing, whether others see them. The not-found page while the app config says there are none | `useBadgesSwitch`, `useMyBadges`, `useNewBadges`, `useWearBadge`, `useShowBadgesOnProfile` | member | noindex | standard | M | after 7 |
| `/profile/:username/badges` | `pages/badges/member.jsx` | What another member has earned; her own goes to `/badges` | `useMemberBadges`, `useGetUserByUsername` | guest | noindex, follow | standard | S | after 7 |
| `/frames` | `pages/frames/page.jsx` | The shop of avatar frames: one on her own picture, large, all of them under it; buying, putting on, taking off. The not-found page while the app config says there are none | `useFramesSwitch`, `useFrameShop`, `useBuyFrame`, `useWearFrame` | guest | noindex | standard | M | after 7 |
| `/settings` | `pages/profile/settings.jsx` (757) | Edit profile, change password, blocked users | `useGetLoggedInUser`, `useUpdateMe`, `useUpdatePassword` | member | no meta | standard | L | 4 |
| `/delete-account` | `pages/profile/delete-account.jsx` (290) | What deletion does, plus the form. Google Play links here | `useAccountToDelete`, `useDeleteAccount`, `useGetWalletBalance` | guest (form: member) | canonical (indexable) | standard | M | 4 |

### 1.3 Auth

| Path | Page file | What it shows / does | Auth | Index | Layout | Size | Phase |
|---|---|---|---|---|---|---|---|
| `/login` | `pages/auth/login.jsx` (89) + `LoginForm`, `GoogleAuthButton`, `LegalLinks` | Email/password and Google sign-in | guest | no meta | auth | S | 4 |
| `/register` | `pages/auth/register.jsx` (89) + `RegisterForm` (598) | Register, 13+ consent | guest | no meta | auth | M | 4 |
| `/forgot-password` | `pages/auth/forgot-password.jsx` (44) + `ForgotPaswordForm` | Request a reset e-mail | guest | no meta | auth | S | 4 |
| `/change-password` | `pages/auth/change-password.jsx` (44) + `ChangePasswordForm` | Reset with `?UserId=&token=` | guest | no meta | auth | S | 4 |
| `/auth/success` | `pages/auth/auth-successful.jsx` (164) | Takes the token (hash or query), stores it, returns to the saved path | guest | no meta | auth | S | 4 |
| `/auth/error` | `pages/auth/auth-failed.jsx` (112) | Login failure, suspension (`?until=`, `?permanent=`, `?error=`) | guest | no meta | auth | S | 4 |

### 1.4 Writer studio

| Path | Page file | What it shows / does | Data hooks | Auth | Index | Layout | Size | Phase |
|---|---|---|---|---|---|---|---|---|
| `/dashboard/works` | `pages/work/dashboard.jsx` (144) + `Work*` components | The author's works: filters, grid, empty state | `useGetMyWorks` | protected | no meta | studio | M | 5A |
| `/novel/create` | `pages/novel/create.jsx` (299) | New work: title, synopsis, genres, cover (crop) | `useCreateWork`, `useGetGenresList`, `useGetGenreList` | protected | no meta | studio | M | 5A |
| `/dashboard/works/:workId/edit` | `pages/work/edit.jsx` (1246) | Edit work: details, cover, chapters (reorder, delete), privilege system | `useGetWorkById`, `useGetWorkChapters`, `useUpdateWork`, `useUpdateWorkCover`, `useReorderWorkChapters`, `useDeleteChapter`, `useGetGenresList`, `useGetGenreList` | member | no meta | studio | L | 5A |
| `/dashboard/works/:workId/chapters/new`, `…/chapters/:chapterId/edit` | `pages/work/chapter-editor.jsx` (852) + `RichTextEditor` (378) + `editor/chapter-extensions.jsx` | Tiptap chapter editor, images, publish | `useGetWorkById`, `useGetChapterById`, `useCreateChapter`, `useUpdateChapter`, `useDeleteChapter`, `useUploadChapterImage` | member | no meta | studio | L | 5B |
| `/novel/:novelId/wikipedia/:entityId/edit` | `pages/novel/entity-edit.jsx` (1572) | Wiki entry editor: articles (reorder), attributes, gallery, relationships | `useGetEntity`, `useUpdateEntity`, `useDeleteEntity`, `useAddArticle`, `useUpdateArticle`, `useDeleteArticle`, `useReorderArticles`, `useAddGalleryImage`, `useUpdateGalleryImage`, `useDeleteGalleryImage`, `useAddRelationship`, `useUpdateRelationship`, `useDeleteRelationship` | member | no meta | studio | L | 5C |

### 1.5 Information, marketing, contests

| Path | Page file | What it shows / does | Index | Layout | Size | Phase |
|---|---|---|---|---|---|---|
| `/privacy`, `/terms`, `/guidelines` | `pages/legal/page.jsx` (147); texts in `src/content/legal` | Legal pages (owner's texts; `scripts/check-legal-texts.mjs`) | sitemap, worker | standard | S | 6A |
| `/android` | `pages/android/page.jsx` (244) | The Android app page: screenshots, Play link | sitemap, worker | standard | M | 6A |
| `/help` | `pages/help/page.jsx` (454) | Help centre: categories and article list | PageMeta (not in sitemap) | standard | M | 6A |
| `/help/article/:articleId` | `pages/help/article.jsx` (383); Markdown from `src/docs/**` | Help article | PageMeta; noindex when not found | standard | M | 6A |
| `*` | `pages/not-found/page.jsx` (21) + `common/NotFoundPage` | 404 | noindex | standard | S | 6A |
| `/about`, `/about/` | `pages/landing/page.jsx` (435), wrapped in `CanonicalRedirect` | About Sard (the old landing page) | sitemap, worker | standard | M | 6B |
| `/home`, `/home/` | `CanonicalRedirect` to `/` (the worker 301s) | — | redirect | — | — | — |
| `/authorsbenefits` | `pages/authorsbenefits/page.jsx` (607) | Benefits for writers. Has its own header with a logo `h1` | Helmet canonical | bare → standard | M | 6B |
| `/earnings` | `pages/earnings/page.jsx` (362) | Writer earnings. Markazi Text, copper `#B76E4F`, its own logo `h1` | Helmet | bare → standard | M | 6B |
| `/metwekpeida` | `pages/wekipeida/page.jsx` (255) | Wiki guide, full-screen scroll-snap. Markazi, brown `#3D2817`, its own logo `h1` | Helmet | bare → standard | M | 6B |
| `/contests/im-special` | `pages/contests/im-special.jsx` (768) | The competition page: novels, join | PageMeta | standard | L | 6B |
| `/contests/judging-criteria`, `/winning-rules`, `/important-notes` | `pages/contests/*.jsx` (91–102) | Contest rules | PageMeta | standard | S | 6B |

`useGetCompetition`, `useGetCompetitionNovels`, `useGetMyParticipations` serve `im-special`. `useGetActiveCompetitions` serves the header menu.

---

## 2. Shared components and who depends on them

| Legacy component | Used by | Becomes | Phase |
|---|---|---|---|
| `common/Header.jsx` (350) + `MobileNavigation.jsx` (571) + `SearchBar.jsx` | About 30 pages render `<Header/>` themselves | `ui/layout/SiteHeader`, `BottomNav`, `AccountMenu`, `SearchField`, rendered once by the layout | 0C (old files deleted in 0C) |
| `common/SiteFooter.jsx` (+ `LegalLinks`) | login, register (`LegalLinks`), landing, legal, android | `ui/layout/SiteFooter` in the standard layout. Keep `LegalLinks` and its `aria-label="الشروط والسياسات"` | 0C |
| `common/AndroidBetaBanner.jsx` + `.css` | `App.jsx` (every page except `/android`, the reader included) | Restyled in place. `#site-banner`, «إخفاء الإعلان», the 30-day dismissal key and `--site-banner-height` / `--site-banner-offset` stay | 0A |
| `common/AppRouter.jsx` (`PageLoading`, `PageErrorBoundary`) | All routes | Layout routes; the fallback inside `<main>` | 0A (tokens), 0C (layouts) |
| `common/PageMeta.jsx`, `CanonicalRedirect.jsx`, `ScrollToTop.jsx` | Most pages | **Unchanged** (SEO plumbing) | — |
| `common/NovelCover.jsx` | home, landing, reader, ReadingListPage, search, notifications, contests | `ui/novel/NovelCover` (logic kept). The old path re-exports it until no imports remain | 0B |
| `common/SafeImage.jsx` | 11 files (comments, posts, hero, library, search, reader, blocked users) | `ui/Avatar`, or an `<img>` with `image-frame` | per page |
| `common/AuthRequiredModal.jsx` | home, novel, reader, ReadingListPage, metwekpeida | A `Sheet`-based version with the same props | 1A |
| `common/ConfirmModal.jsx` | novel, ReadingListPage, entity-edit | `ui/ConfirmDialog` (thin wrapper keeps the old props until the last user moves) | 1B |
| `common/ShareModal.jsx` | novel, `AboutMePost` | `Sheet`. Use `navigator.share` first where available | 1B |
| `common/ReportModal.jsx` | `CommentPanel`, `CommentReplies`, `NovelSidebar`, `PostCommentPanel`, notifications | `Sheet` | 1B |
| `common/StarRating.jsx`, `ReviewStar.jsx`, `CustomStar.jsx` | hero, reviews tab, review modal, ReadingListPage, sidebar | `ui/StarRating` (monochrome) | 1B |
| `common/GenreBadge.jsx` | home, search, ReadingListPage, `WorkCard` | `ui/Chip` (link) | 1A |
| `common/FollowToggle.jsx` | profile, search | `Button` toggle (tonal when following, primary when not) | 2A |
| `common/PenIcon.jsx` | hero, reader | `Icon` (`NotebookPen` / `SquarePen`) | 1B |
| `novel/CommentPanel.jsx` (707) + `CommentReplies.jsx` | reader; `common/PostCommentPanel.jsx` (541) (profile posts) | `CommentItem` + drawer / sheet | 1C (posts: 3B) |
| `novel/AddNovelToReadingListModal.jsx` + `profile/CreateReadingListModal.jsx` | home, novel; profile library | `Sheet` | 1A |
| `common/JoinCompetitionModal.jsx` | `im-special` | `Sheet` | 6B |
| `common/RichTextEditor.jsx` + `editor/chapter-extensions.jsx` | chapter editor | Restyled toolbar, reading font | 5B |
| `novel/NovelCard.jsx` + `NovelCardSkeleton.jsx` | genre | `NovelTile` + skeleton | 2A |
| `ui/button.jsx`, `ui/modal.jsx`, `ui/select.jsx` (legacy) | create, chapter-editor, edit, `LoginForm`, `RegisterForm`, `AuthRequiredModal`, `FollowToggle`, `MyNovels`, `CoverCropModal`, `WorkFilters`, `WorkGrid` | `src/ui/Button`, `Sheet`, `Select`. The folder is deleted when it has no importers | 7 |
| `auth/protected-route.jsx` | create, dashboard | Same logic. The loading state becomes a skeleton; drop the `console.log`s and the English «Checking authentication...» | 5A |

---

## 3. Findings that shape the rewrite

1. **The legacy font helpers render ExtraBold.** Only `@fontsource/noto-sans-arabic/800.css` is loaded (`main.jsx`).
   `noto-sans-arabic-medium` (686 uses), `-bold` (397) and `-extrabold` (259) all render with the 800 face.
   - This was verified in Chromium: text at 400, 500 and 800 has identical width.
   - The reader's default font `noto` (`'Noto Sans Arabic'`) renders every chapter in **ExtraBold**.
   - Fixed in Phase 0A (DS §4, D6).
2. **Two h1s on desktop.** `Header.jsx` renders the logo as `<h1>سَرْد</h1>`. Every page that renders `<Header/>` gets a
   second h1 on desktop.
   - Home and profile have no h1 of their own.
   - The help article maps Markdown `#` to `h1`, which adds another.
   - `authorsbenefits`, `earnings` and `metwekpeida` draw their own logo h1.
   - Fixed in 0C (logo becomes a link) and in each page's phase.
3. **Hard-coded colours everywhere.** Examples: `#2C2C2C`, `#1C1C1C`, `#3C3C3C`, `#4A4A4A`, `#4A9EFF`, `#0077FF`, `#12223D`,
   `text-white`, gray/red utilities, copper and brown on the marketing pages. Map them with the table in §6. Nothing in the
   legacy code reads tokens, so light mode is impossible until a page is migrated. That is why the flag exists (DS §2.2).
4. **Global hacks to remove:**
   - `padding-bottom: 80px` on `main` and `.min-h-screen` under 768px (`index.css`),
   - the `img` error handler that swaps in a white avatar SVG (`main.jsx`), which is invisible on light,
   - `img::before` painting `#2C2C2C`,
   - the dark sonner `Toaster` (`#2C2C2C`, `bottom-right`).
5. **Brand assets are broken.**
   - `favicon.ico` is 32×18.
   - `apple-touch-icon` = `/logo.png`, a white mark on transparent.
   - `/logo.png` is the Organization logo in JSON-LD and is invisible on white.
   - There is no manifest, `theme-color`, `color-scheme` or `viewport-fit=cover`.
   - DS §15.
6. **Icons:** three sets.
   - `react-icons` is used only in `profile/page.jsx`.
   - Material Symbols is used in supporters and other pages, with its own `@font-face`.
   - Lucide is everywhere else.
   - Lucide only after the rewrite.
7. **Fonts loaded for one page each:**
   - Cairo and Scheherazade (reader options),
   - Markazi Text (earnings, metwekpeida),
   - Amiri (reader; keep it).
8. **Accessibility.**
   - The home featured carousel auto-rotates every 5s with no pause control (WCAG 2.2.2).
   - The competitions menu opens on hover.
   - Many icon buttons rely on `title` or nothing.
9. **Lint baseline:** `npx eslint .` reports 109 problems (97 errors, 12 warnings) before any work. The bar is "clean on touched
   files", not "clean repo".
10. **Tests pin some structure.** Keep these, or update the selector in the same change (never the asserted behaviour):

| Selector or assertion | Spec |
|---|---|
| `#site-banner`, «إخفاء الإعلان» | android-beta |
| The reader's first `div.sticky.top-0` sits under the banner, then at y=0 | android-beta |
| `/authorsbenefits` sticky bar, `/metwekpeida` `.scroll-snap-container` under the banner | android-beta |
| `main h1` «سرد على هاتفك» with exactly one h1 in main (`/android`) | android-beta |
| `main article h1` | legal-pages.build |
| «رواية الأسبوع المميزة» heading on `/` | root-home-routing.build |
| `ul.chapter-scroll`, `p[data-kind="center"]` | chapter-reader-scroll, chapter-formatting |
| `[data-sonner-toast]` | gift-message, post-limits |
| `getByRole("alert")` | several |

---

## 4. Legacy and dead code

These have no importer and no route; this was checked by grep on 2026-12-13. Delete them in the phase that touches their area, or in
Phase 7. Per the project safety rule, list them first (`ls` / `git grep`), then delete.

**Phase 7 (2026-12-14) deleted what was left of this list**, after an import-graph check from `src/main.jsx` (dev routes
included) and a grep for each file. Earlier phases had removed the rest. Deleted in Phase 7:

- `components/ui/{button,input,modal,select}.jsx`, `components/common/{Card,FollowFrame,GenreBadge,NovelCover,SafeImage}.jsx`
  (`NovelCover` was the old path that re-exported `ui/novel/NovelCover`), `components/profile/{BadgesList,UpdateUserModal}.jsx`
- `utils/dummy.js`, `utils/format-views.js`, `hooks/entity/useUploadGalleryImage.js` (Phase 5C deletes it too),
  `src/css/custom.css`, `ui/theme/useForcedTheme.js`
- `src/App.css` (Swiper, `--home-*`, `.btn-underline`, `.chapter-scroll`: no user left)
- `src/assets/{react.svg,mainPicture.jpg,metsard-13.jpg,earnings-background.webp,metsard-1.webp,sard-author.png}`
- `src/locale/en` and its import in `src/i18n.js`
- `I'mspecial-ex.html`, `example-nav.html` (and `index.css`'s `@source not` line for the first)
- In `index.css`: the `[data-legacy]` base styles, the global `img` rules (`min-height`, hidden empty `src`, `img::before`), the
  Material Symbols `@font-face` and classes, `.tajawal-*`, `.animate-shake`, `.animate-float`, the webkit scrollbar rules and
  `.custom-scrollbar*` / `.scrollbar-hide` (the thin outline-tone scrollbar is now one standard rule in `theme.css`)
- In `main.jsx`: the global `img` error handler. Covers (`NovelCover`) and avatars (`Avatar`) already handled a failure
  themselves; the five images that leaned on the handler now do too (a comment's picture, the share sheet's preview, a
  reading list's cover, the settings' banner, the wiki gallery)
- Dependencies: `swiper`, `react-icons`, `@fontsource/{cairo,markazi-text,material-symbols-outlined,noto-sans-arabic,
  scheherazade-new}`

Kept on purpose: the `.noto-sans-arabic-*` classes in `index.css` (stored wiki articles carry them; `safe-html.js` keeps
them), `public/badge-*.png` (public URLs the dead `BadgesList` handed out as images; stored data may still point at them), `design-review/` and `social-bot-auth.txt` (the owner's call;
neither is served).

**Pages:**
- `pages/contests/page.jsx` (not routed).

**Components:**
- `ui/input.jsx`
- `profile/UpdateUserModal.jsx` (444)
- `novel/NovelStars.jsx`, `novel/ChaptersList.jsx`, `novel/NovelRatings.jsx`, `novel/CommentsList.jsx`, `novel/NovelCate.jsx`,
  `novel/NovelCharacters.jsx`, `novel/ChapterTable.jsx`
- `common/Card.jsx`, `common/FollowFrame.jsx`
- `common/NovelRatings`: a 1-byte file with no extension
- `work/EditWorkModal.jsx`, `work/ManageChaptersModal.jsx`, `work/ChapterDeleteModal.jsx`, `work/WorkSummary.jsx`

**Code and assets:**
- `utils/dummy.js`, `hooks/entity/useUploadGalleryImage.js`
- `src/css/custom.css` (a Docusaurus leftover, not imported)
- `src/locale/en` and the English i18n plumbing (Sard is Arabic-only)
- `src/assets/react.svg`, `src/assets/mainPicture.jpg`, `src/assets/metsard-13.jpg`
- `public/vite.svg`

**Repo root:**
- `I'mspecial-ex.html`, `example-nav.html`.
- `design-review/` (a generic SaaS checklist and an old Figma export) is the owner's call. It is not used by the build.

**Become dead during the rewrite:**
- `common/Header.jsx`, `MobileNavigation.jsx`, `SearchBar.jsx` (0C)
- `components/ui/{button,modal,select}.jsx` (7)
- Most of `App.css` (Swiper and `--home-*`)
- The legacy blocks in `index.css`: Material Symbols, `noto-sans-arabic-*` once nothing uses them, the scrollbar, `img::before`
- Dependencies: `swiper`, `react-icons`, `@fontsource/{noto-sans-arabic, cairo, scheherazade-new, markazi-text,
  material-symbols-outlined}`

Not part of this work: the tracked file `social-bot-auth.txt` at the repo root was checked. It is 5 bytes (one short
line) and holds no credential. It can be removed in the Phase 7 cleanup if nothing uses it.

---

## 5. Phased rewrite plan

Every phase is one builder pass. It ships on its own, keeps production working, and runs the CLAUDE.md loop (Design →
Debug → Redesign until the screenshots show no issues).

Phases 1–6 can be reordered within a number, but 0A → 0B → 0C come first. Light mode reaches visitors only in Phase 7 (D2).

### 5.0 Checks for every phase

Each phase lists only its extra checks on top of these.

| # | Check |
|---|---|
| C1 | `npm run build` passes. |
| C2 | `npx eslint <every touched file>` is clean. Don't add problems elsewhere. |
| C3 | `npm run lint:design` (from 0B) is clean for every migrated file, which is added to the script's list in the same change. |
| C4 | The visual harness (`tests/visual/`) screenshots each touched route at **390×844 and 1440×900**, in **dark and light** (light via `sard-theme-preview`). Spot-check 768 and 1024. The screenshots are reviewed. No horizontal scroll at 390 (`scrollWidth <= innerWidth`). `html[dir="rtl"]` holds and the layout reads right to left. |
| C5 | No `console.error` and no `pageerror` while the harness runs. |
| C6 | Helmet output is unchanged. `tests/seo-meta.build.spec.js` (0B) compares, for each indexable route in the phase, the title, description, canonical, robots, `og:*`, `twitter:*` and JSON-LD with the golden values captured before the refactor. |
| C7 | Exactly one `h1` in the page. Each page keeps the text of its current h1; only pages that had none get one (DS §16). |
| C8 | Content links are real `<a href>`: tiles, rows, chapter rows, chips, breadcrumbs, pagination, author names. |
| C9 | The existing Playwright specs pass (`npm run test:e2e`, both projects). Selectors may be updated; asserted behaviour may not. |
| C10 | Keyboard pass. Tab through the page in visual order. Menus open, move and close (Escape returns focus). Sheets and dialogs trap focus and return it. Focus is always visible. |
| C11 | Reduced motion. A run with `reducedMotion: "reduce"` shows no sliding or shimmer. |
| C12 | Touch targets. On the 390 run, every interactive element in the header, bottom nav and touched components is at least 44×44, or uses `hit-target`. |
| C13 | After deploy, for each indexable route touched: the Googlebot curl check from CLAUDE.md on one real URL, covering the 200 status, `<title>`, `rel="canonical"` and internal links. |

### Phase 0A: Foundation (tokens, theme, fonts, brand)

**Scope:**
- `src/styles/theme.css` (DS §4) and its import in `src/index.css`.
- The `index.css` clean-up and the legacy class remaps (DS §4).
- `index.html`:
  - metas,
  - the no-flash script,
  - icon and manifest links (DS §2.3, §15.4),
  - nothing marked `data-rh` changes.
- `.env` with `VITE_THEME_SWITCHING=0`.
- `src/ui/theme/` (store, `useForcedTheme`, `ThemeControl`; not shown anywhere yet).
- `src/main.jsx`:
  - Tajawal 400/500/700/800,
  - the themed `Toaster` (DS §11.12),
  - keep the `vite:preloadError` handler.
- `vite.config.js`: the preload regex.
- Fonts:
  - Add `@fontsource/noto-naskh-arabic@5.3.0` (exact).
  - Reader hotfix: the `noto` option maps to `var(--font-reading)` (D6).
  - Drop the global `noto-sans-arabic/800.css` import once the classes are remapped.
- Brand:
  - `scripts/brand/make-icons.sh` and `scripts/brand/og-default.html`,
  - new `public/` files: favicon (ico, svg), apple-touch-icon, icon-192/512, the maskable icon, `manifest.webmanifest`, `logo.png`, `og-default.jpg`,
  - `src/ui/brand/LogoMark.jsx` (DS §15).
- `AppRouter` `PageLoading` and the error boundary on tokens. `AndroidBetaBanner` on tokens (`bg-surface-container`, with no
  blue fill).

**Extra checks:**
- With the flag off, `<html data-theme="dark">` is set before the first paint. Assert it in a `page.addInitScript` that
  reads the attribute at `DOMContentLoaded`.
- With the preview on and `colorScheme: "light"` emulated, the page resolves to `light`, and switches live when the emulated scheme
  changes.
- The favicon shows at 16 and 32 in both browser themes. The apple-touch icon is 180×180 and opaque. The manifest parses as JSON
  with the fields in DS §15.2.
- `og-default.jpg` is 1200×630 and under 150 KB. `logo.png` is 512×512, the mark is visible on white, and the URLs are unchanged.
- Before/after screenshots of 5 legacy pages (home, novel, chapter, profile, legal). The only differences are the lighter weights
  of the remapped font classes, the body background and the toast style.
- The chapter text renders in Noto Naskh 400. Check with a width comparison or the DevTools computed font.

### Phase 0B: Primitives, harness, guard

**Scope:**

- `src/ui/`, built to DS §11:
  - `Icon`, `Button`, `IconButton`, `Chip`, `Tabs`, `SegmentedControl`,
  - `SearchField`, `TextField`, `TextArea`, `Select`, `Checkbox`, `Radio`, `Switch`,
  - `Card`, `SectionHeader`, `Container`, `PageHeader`,
  - `Sheet`, `ConfirmDialog`, `Menu`, `Tooltip`,
  - `Avatar`, `CountBadge`, `Dot`, `Pill`,
  - `Skeleton`, `EmptyState`, `ErrorState`, `ErrorRetryPanel`, `Spinner`, `ProgressBar`,
  - `Pagination`, `LoadMore`, `Breadcrumbs`, `StarRating`.
- `src/ui/novel/`:
  - `NovelCover` (moved; the old path re-exports it),
  - `NovelTile`, `NovelRow`, `RankedItem`, `Shelf`, `CoverGrid`, `PicksMosaic`, `ChapterRow`, `Stat`, `AuthorLine`, `StatusPill`.
- `src/ui/format.js` with `node --test` unit tests (`npm run test:unit`, no new dependency).
- `src/utils/cx.js`.
- Add `@floating-ui/dom@1.7.4` as a direct dependency, exactly; it is already in the lockfile.
- `/__ui` style-guide route, dev only (`import.meta.env.DEV`), showing every primitive in every state.
- `tests/visual/`:
  - harness helpers: console guard, no horizontal scroll, one h1, link-href, tap-size, 4-variant screenshot,
  - API fixtures from mocked JSON, in the style of the existing specs,
  - a spec for `/__ui`.
- `tests/seo-meta.build.spec.js`: capture the golden meta of every indexable route **from the current build before any page
  changes**, then compare from now on. Representative URLs, with mocked API:
  - `/`, `/about`, `/leaderboard`, `/privacy`, `/terms`, `/guidelines`, `/android`, `/help`,
  - a help article, a genre (page 1 and page 2), a novel, a chapter, a wiki, a wiki entry, an author profile,
    `/authorsbenefits`, `/earnings`, `/metwekpeida`, the four contests pages.
- `scripts/check-design.mjs` + `npm run lint:design` (DS §17).

**Extra checks:**
- Keyboard specs:
  - `Menu`: arrows, Home/End, Escape returns focus.
  - `Sheet`: focus trap, Escape, focus return, body scroll lock.
  - `Tabs`: in RTL, ArrowLeft goes to the next tab.
  - `StarRating` input.
  - `Switch`, `SegmentedControl`.
- `/__ui` passes C4, C5, C11 and C12 in all 4 variants and inside each reader theme (`data-reader-theme` wrapper).
- `format.js` outputs: «1,250», «1.2 ألف», «4.5», «25 ديسمبر 2025».

### Phase 0C: The shell (header, bottom nav, account menu, footer, layouts)

**Scope:**

- `src/ui/layout/`:
  - `StandardLayout`, `ReaderLayout`, `AuthLayout`, `StudioLayout`, `BareLayout`,
  - `SiteHeader`, `StudioHeader`, `BottomNav`, `AccountMenu`, `SiteFooter`, `SkipLink`.
- `routes.jsx` gains `layout` and `legacy` on every route. `AppRouter` uses layout routes, with `Suspense` inside `<main>`.
- Remove `<Header/>` and page-level `<SiteFooter/>` from every page:
  - `layout: "bare"` for `authorsbenefits`, `earnings`, `metwekpeida` until 6B,
  - `auth` pages keep `LegalLinks` through `AuthLayout`.
- Delete `Header.jsx`, `MobileNavigation.jsx` and `SearchBar.jsx` once nothing imports them.
- Delete the `index.css` bottom padding hack.
- Theme controls are wired up but hidden while the flag is off.

**Where the old mobile drawer links go** (every link must still be reachable):

| Old link | New place |
|---|---|
| Search | Bottom nav اكتشف; the header search field on desktop and tablet |
| Contests | Desktop menu; account sheet (المسابقات); Discover page (2A) |
| Studio | Header pen (authors) or desktop button; account menu |
| Reading lists | Account menu قوائمي |
| Profile | Account menu header row |
| Notifications | Bottom nav; desktop bell |
| Settings | Account menu |
| Login / register | Header |
| authorsbenefits, earnings, metwekpeida, help | Footer; help also in the account menu |

**Extra checks:**
- Every route renders exactly one header and one footer (or none, per layout), with no leftover legacy nav. The bottom nav is
  hidden on reader, auth and studio routes and at ≥1024.
- The android-beta banner tests pass unchanged, including the reader bar and banner offsets.
- The desktop header no longer contributes an h1. List the routes that still have no h1 (home, profile, library, studio): their phases fix them.
- Guests see «دخول». Signed-in users see the avatar menu with all items. Authors see the mobile pen. The unread dot shows on the bell
  and the bottom-nav slot with a mocked unread count.
- Each legacy page's own content still renders (screenshot diff limited to the shell).

### Phase 1A: Home

**Blueprint** (app order, DS §11.8):

1. A visually hidden h1 «اكتشف الروايات العربية على سرد».
2. «رواية الأسبوع المميزة» as a static hero for the top trending novel:
   - a blurred cover backdrop,
   - cover 144 on mobile, 200 on desktop, with `priority`,
   - title, author, synopsis (2 lines), and «ابدأ القراءة».
   - No auto-rotation (WCAG 2.2.2).
3. «مختارات لك» `PicksMosaic`: up to 10 novels, from recommendations (`useGetNovelRecommendations`, from the last read) and then
   trending, excluding the hero and novels being read. This is the app's `HomeComposition.picks` rule.
4. «أكمل القراءة» (signed in, `useGetReadingHistory`): a shelf with a progress bar under each cover.
5. «الأكثر رواجًا»: a shelf of trending minus the picks, up to 15. Fetch `useGetRankings("Trending", 26)` once.
6. «وصل حديثًا»: a shelf from `useGetRankings("NewArrivals", 12)`.
7. «تصفّح حسب النوع»: genre link chips, then the three genre showcases as shelves (`GenreShowcase` restyled).
8. «الأعلى على الإطلاق»: 10 `RankedItem`s from `useGetRankings("AllTime", 10)`, in 2 columns from `lg`.

Each section is independent: it has its own skeleton and its own `ErrorRetryPanel`. An empty section is hidden, but a failed one is
not. Swiper is removed from home. `AuthRequiredModal` and `AddNovelToReadingListModal` move to `Sheet`.

**Extra checks:**
- `root-home-routing.build.spec.js` passes (the heading «رواية الأسبوع المميزة» is visible).
- The LCP image is the hero cover, with `fetchpriority="high"`.
- Home JS (gzip) does not grow compared with before (Swiper is gone).
- Every tile is an `<a href="/novel/…">`.

### Phase 1B: Novel page and its modals

**Blueprint:**

- A blurred-cover backdrop fading into `surface`.
- Breadcrumbs: سرد › روايات {genre} › {title}.
- Mobile layout, in order:
  - cover 144, centered,
  - h1 title,
  - `AuthorLine`,
  - status pill and genre chips (links),
  - stats (reads, chapters, the score with stars, followers),
  - a full-width primary button: «ابدأ القراءة», or «أكمل القراءة: {chapter}» when there is progress,
  - a row of circle buttons: add to list, gift, share, more (report, موسوعة الرواية).
- Desktop: `lg:grid-cols-[240px_1fr]` (cover and actions at the start). From `xl`, a third column (280) for the
  `NovelSidebar` panels: supporters (link to `/supporters`), recent gifts, recommendations.
- Tabs (in-page state, no new param):
  - نبذة: synopsis in `body-lg`, tags.
  - الفصول: `ChapterRow` list with a sort toggle and the current-chapter mark.
  - المراجعات: `ReviewItem` list and «اكتب مراجعة».
- «موسوعة الرواية» is a link to `/novel/:id/wikipedia`.
- These move to `Sheet` / `ConfirmDialog`: `ReviewModal`, `SendGiftModal`, `UnlockPrivilegeModal`, `ShareModal`, `ReportModal`,
  `ConfirmModal`. `StarRating` becomes monochrome.

**Extra checks:**
- The Helmet block of the novel page (it uses Helmet directly, with the canonical) is byte-identical.
- One h1, the title (`NovelHeroSection`'s).
- Chapter rows are links.
- `gift-message.spec.js` passes.
- Review like, unlike and delete work against mocks.

### Phase 1C: Chapter reader

**Blueprint:** DS §6 and DS §12 (reader).

- Split `chapter-reader.jsx` into `pages/novel/reader/`:
  - `ReaderPage`, `ReaderTopBar`, `ReaderBottomBar`, `ReaderSettings` (sheet or popover), `ChapterListPanel` (drawer or sheet),
  - `EndOfChapterCard`,
  - `useReaderSettings`, which migrates the old keys once and then deletes them:

| Old key | Migration |
|---|---|
| `readerTheme` | `dark` → `null` (follow the site); `light` and `sepia` are kept |
| `readerFontFamily` | `noto`, `cairo`, `scheherazade` → `naskh`; `amiri` and `tajawal` are kept |
| `readerFontSize` | every value is kept, 18 included, and a migrated reader keeps the old line height 2.0 (lead, 2026-12-14: the old reader stored its defaults on first open, so returning readers must see exactly what they saw; only new readers get 20 / 1.9) |
| `readerContinueReading` | → `autoNext` (kept, D5) |
| `readerCustom*` | → `custom: { page, ink }`, theme `custom` when it was in use (kept, D5) |
| `readerFocusMode` | → `focusMode` (kept, D5) |

- Restyle `ChapterParagraph` (blocks, italic spacing, paragraph-comment pill).
- `CommentPanel` / `CommentReplies` become `CommentItem` + a drawer (≥1024) or a sheet.
- Remove the Cairo and Scheherazade imports. Import Naskh and Amiri subset files only. Add the Naskh preload (DS §5.2).

**Extra checks:**
- `chapter-reader-scroll`, `chapter-formatting`, `chapter-dates` (both projects) and the android-beta reader-bar test pass.
  Keep `ul.chapter-scroll`, `p[data-kind="center"]`, and a first `sticky top-0` bar, or update those selectors.
- A migration spec seeds the old localStorage keys and asserts the new `sard-reader` JSON and the rendered font, size and theme.
- Screenshots of 3 page themes × 2 site themes × 2 widths. Contrast of the text on the page matches DS §6.
- Chapters never navigate by themselves. Reading progress is still sent (`useTrackReadingProgress`, mocked).
- One h1 (the chapter title). Helmet is byte-identical.

### Phase 2A: Discover, genre, leaderboard, supporters

**Blueprint:**

- `/search` without `q` becomes the Discover browse panel, as in the app:
  - the search field with focus on desktop only,
  - genre chips (links),
  - «الأكثر رواجًا» shelf,
  - leaderboard card (link),
  - active competitions (links),
  - «وصل حديثًا».
- `/search?q=`: route-free tabs روايات / كتّاب, using `NovelRow` results and user rows with a `FollowToggle` button, plus `LoadMore`.
- `/genre/:slug`:
  - breadcrumbs, the h1 (keep today's text),
  - a `SegmentedControl` or `Select` for `sorting`, a filter chip for `completed`,
  - a `CoverGrid` of `NovelTile`,
  - `Pagination` that keeps every param.
  - The canonical and robots logic is untouched.
- `/leaderboard`: a period `SegmentedControl` (keep its current state mechanism) and ranked rows (rank by weight, avatar,
  name, points).
- `/novel/:slug/supporters`: the same ranked rows, Lucide instead of Material Symbols, and breadcrumbs.

**Extra checks:**
- The genre pagination links keep `sorting` and `completed`, and page 1 has no `page` param.
- The genre canonical with `?page=2` is unchanged (golden meta).
- The search page keeps `noindex, follow`.

### Phase 2B: Wiki list and entry

**Blueprint:**

- Wiki list:
  - breadcrumbs, h1,
  - category chips,
  - an entry grid (cards with image, name and category),
  - «إضافة» for members (`CreateCategoryModal` and `CreateEntityModal` become sheets).
- Entry: breadcrumbs, a header with image and name, an attributes table as a definition list in a card, articles (`max-w-text`
  typography), a gallery, and relationships as linked rows. An edit link for permitted users goes to the 5C editor.

**Extra checks:** the conditional `noindex, follow` on both pages is unchanged (golden meta for an empty and a full wiki).

### Phase 3A: Library, reading lists, notifications

**Blueprint:**

- `/library`: an h1 «مكتبتي», continue reading first, then a `CoverGrid` or `NovelRow` list with progress. Guests get the sign-in empty
  state (DS §11.12).
- Reading list pages: a header (name, owner `AuthorLine`, count, follow / unfollow, and for owners edit and delete), then `NovelRow`s
  with remove. `UpdateReadingListModal` becomes a sheet.
- `/notifications`: grouped `NotificationRow`s (DS §11.15), «تحديد الكل كمقروء», `LoadMore`, a guest empty state, and `PageMeta`
  with a title and `noindex` (D10).

**Extra checks:** marking one notification read and marking all read update the unread dot in the header and bottom nav (mocked).

### Phase 3B: Profile

**Blueprint:**

- Header:
  - avatar 96 on mobile, 128 on desktop,
  - h1 display name,
  - `@username`,
  - bio (`dir="auto"`),
  - stats (followers and following open `FollowersModal` as a sheet),
  - follow / block buttons (`BlockToggle` via the menu),
  - `BadgesList`.
- Route tabs `?tab=about-me | my-works | reading-lists | points`, unchanged. `?post=` still opens a post.
- `AboutMe`: posts feed with `AboutMePost`, `CreatePostModal` as a sheet, and `PostCommentPanel` using `CommentItem`.
- `MyNovels`: a `CoverGrid`.
- `Library`: reading lists, with `CreateReadingListModal` as a sheet.
- `react-icons` is removed.

**Extra checks:**
- `post-limits.spec.js` passes.
- The profile's conditional `noindex, follow` is unchanged.
- The canonical follows a renamed user, as today.

### Phase 3C: Wallet (points tab)

**Blueprint:**

- `PointsWallet`: a balance card (`formatNumber`, the sign handled as in the app's `balancePoints`) and a history list.
- `RechargePointsModal` and `WithdrawPointsModal` become sheets with steps.
- States: pending withdrawals use a `Hourglass` pill. Success is an icon plus text, never green.

**Extra checks:** `wallet-cancel-withdrawal.spec.js` passes. Amounts render with Western digits and the correct sign.

### Phase 4: Auth, settings, delete account

**Blueprint:**

- Auth pages per DS §12 (auth):
  - Google as an outlined button, then «أو», then `TextField`s, then the primary submit,
  - the 13+ consent checkbox on register,
  - one blue link to the other screen,
  - `/auth/success` and `/auth/error` as centered state pages, with `?until=` / `?permanent=` text unchanged.
- `/settings`:
  - sections in cards: profile (avatar, name, bio), «المظهر» (`ThemeControl`, hidden while the flag is off), password, blocked users,
  - links to delete-account and the legal pages.
- `/delete-account`: text in `max-w-text`, then the form in `max-w-form`, with the destructive confirm.
- Add `PageMeta` titles with `noindex` to auth and settings (D10).
  - Except `/login` and `/register`: they stay indexable with the site's default head (the lead's decision in
    `docs/seo/indexing-decisions.md`; their golden values are in `tests/seo-meta`). Phase 4 gave titles and `noindex` to
    `/forgot-password`, `/change-password`, `/auth/success`, `/auth/error` and `/settings` only.

**Extra checks:**
- The login, register, reset and Google flows work against mocks.
- `auth/success` still reads the token from the hash and the query and returns to the saved path.
- `/delete-account` meta is unchanged.

### Phase 5A: Studio dashboard, create, work edit

**Blueprint:**

- `StudioLayout` and `StudioHeader`.
- Dashboard:
  - `PageHeader` with «رواية جديدة» (primary),
  - `WorkFilters` as chips,
  - a `CoverGrid` of `WorkCard` with status pills,
  - an empty state «ابدأ روايتك الأولى».
- Create and edit work:
  - a two-column form on desktop, cover first (`CoverPicker` and `CoverCropModal` as a sheet),
  - `TextField`s, genre chips,
  - a chapters list (`ChapterRow` variant with drag handle and delete) on the edit page,
  - `PrivilegeSystemSetup` restyled,
  - a sticky save bar on mobile,
  - the work page's «⋮» (the app's, with its dialogs' words): «إخفاء الرواية» or «نشر الرواية» (a hidden novel's notice
    has «نشر الرواية» too), and «حذف الرواية», held until she types the title, with «إخفاء بدلًا من ذلك» while it is public.
- `protected-route` gets an Arabic skeleton and no `console.log`.

**Extra checks:** creating, editing, reordering and deleting a chapter work against mocks, and so do hiding, publishing and
deleting the novel. Unsaved changes prompt before leaving (a deleted novel's page leaves without asking).

### Phase 5B: Chapter editor

**Blueprint:**

- Studio header with the save state.
- A sticky toolbar (`surface-container-low`, 48) with Lucide icon buttons for the Tiptap marks and blocks (bold, italic, center,
  quote, scene break, image).
- Title field in `headline-sm`. Text in `font-reading` 20/1.9 in `max-w-reader`.
- Publish and delete use `ConfirmDialog`.

**Extra checks:**
- `chapter-editor-paste.spec.js` and `chapter-formatting.spec.js` pass. `.ProseMirror` stays.
- Image upload works against mocks.
- Italic and bold render as they do in the reader.

### Phase 5C: Wiki editor

**Blueprint:**

- Split `entity-edit.jsx` (1572) into section components: details, articles (reorder), attributes, gallery, relationships.
- `AddArticleModal`, `AddAttributeModal`, `AddRelationshipModal` and `EditRelationshipModal` become sheets.
- Deletes use `ConfirmDialog`.

**Extra checks:** each create, update and delete path works against mocks. Article reorder works by keyboard too (move-up and move-down
buttons).

### Phase 6A: Legal, help, help article, not-found, android

**Blueprint:**

- Legal: text template (DS §12), `main article h1` kept, texts untouched (`check-legal-texts.mjs`).
- Help: a search field, category cards and article rows.
- Help article: text template. Markdown `#` renders as `h2`, so the page has one h1.
- Not-found: `EmptyState` with «الصفحة غير موجودة» and links to home and Discover.
- `/android`: identity restyle that keeps every asserted text, link, image size and the region «صور من التطبيق».

**Extra checks:** `legal-pages.build.spec.js`, `android-beta.spec.js` and `android-beta.build.spec.js` pass, and so does the
Googlebot check on the legal pages and `/android`.

### Phase 6B: About, marketing pages, contests

**Blueprint:**

- `/about`: identity rebuild of the landing page (the h1 text «اكتشف عالماً من…» is kept; specs assert it).
- `/authorsbenefits`, `/earnings`, `/metwekpeida`:
  - move from `bare` to `standard`,
  - drop their logo h1s, Markazi, copper and brown,
  - keep the structures the android-beta spec measures, or update those selectors in the same change.
- Contests: the `im-special` page uses a hero, rules links, a novels `CoverGrid` and join (`JoinCompetitionModal` as a sheet). The rules
  pages use the text template.

**Extra checks:** the android-beta banner offset tests for `/authorsbenefits` and `/metwekpeida` pass, and the golden meta of all
seven pages is unchanged.

### Phase 7: Light-mode launch and clean-up

**Done 2026-12-14/15**, on top of Phase 5C (every page migrated): `VITE_THEME_SWITCHING=1`; the forcing of unmigrated
routes, `useForcedTheme`, the last `legacy` flag and the legacy base styles removed; `--color-*: initial`;
`lint:design` over all of `src/`; D19 decided (`field`, `panel` tokens, DS §3.1); the §4 deletions above; `/login`
and `/register` set the default head themselves (`DefaultMeta`); pictures in stored HTML (old chapter paragraphs,
wiki articles) hide when their address is dead (`src/ui/hide-broken-images.js`).

**Scope:**

- Set `VITE_THEME_SWITCHING=1` (in `.env` and the build environment). Remove `legacy` forcing from `routes.jsx`.
- Add `--color-*: initial;` at the top of the `@theme` in `theme.css` to remove Tailwind's default palette. Build, then fix whatever
  still uses it.
- Run `lint:design` over all of `src/`.
- Delete:
  - the dead code (§4),
  - `components/ui/*`,
  - the Material Symbols `@font-face` and the legacy CSS in `index.css` and `App.css`,
  - the global `img` error handler in `main.jsx`,
  - `src/locale/en` and its plumbing.
- Remove the dependencies `swiper`, `react-icons` and the five unused `@fontsource` packages.
- Full sweep: the harness on every route in all four variants, plus 768 and 1024. Run a reduced-motion pass and the keyboard pass on the header,
  account menu, a sheet and the reader.

**Extra checks:**
- The Googlebot curl check on `/`, `/about`, `/leaderboard`, `/privacy`, `/android`, one genre, one novel, one chapter, one
  wiki, one wiki entry and one author profile.
- First-visit behaviour: a light-OS browser gets light, a dark-OS browser gets dark, and a stored choice wins. The toggle in the
  footer works for a guest.
- Total JS on home, novel and chapter is not larger than before Phase 0A.
- No `dark:` variant appears inside the reader.

---

## 6. Legacy colour → token map (for migrating pages)

| Legacy value | Token / class |
|---|---|
| `#121212`, `#1C1C1C`, `#2C2C2C` (page backgrounds) | `bg-surface` |
| `#3C3C3C`, `bg-gray-800` (cards) | `bg-surface-container` |
| `#4A4A4A`, `bg-gray-700` (inputs, chips, hover fills) | `bg-surface-container-high` |
| `#5A5A5A`, skeleton greys | `skeleton` / `bg-surface-container-highest` |
| `text-white`, `#FFFFFF` text | `text-on-surface` |
| `text-gray-300/400`, `#9CA3AF`, `#B0B0B0`, `#A0A0A0` | `text-on-surface-variant` |
| `border-gray-600/700`, `#3A3A3A` borders | Remove (tone separation), or `border-outline-variant` for a real divider |
| `#4A9EFF`, `#0077FF`, `blue-500/600` on buttons | `bg-primary text-on-primary` (buttons are monochrome) |
| `#4A9EFF`, `#0077FF` on active or selected state | `text-accent` / `bg-accent` indicator |
| Blue text links | `text-accent-text` (prose only) or `text-on-surface` |
| Red badges and counts | `CountBadge` (inverted) or the accent `Dot` |
| `red-500` errors | `text-error`, `bg-error-container text-on-error-container` |
| Green success, gold, purple, copper, brown | Remove the hue: icon + text, type weight, neutral `Pill` |
| `#12223D` (banner) | `bg-surface-container` |
| `shadow-*` | Remove, or `shadow-floating` (menus only) |
| `noto-sans-arabic-*` classes | Tailwind weights: `font-normal`, `font-medium`, `font-bold`, `font-extrabold` on the `text-*` scale |
