import { lazy } from "react";
import CanonicalRedirect from "../components/common/CanonicalRedirect";
import { ABOUT_PATH, HOME_PATH } from "./site-routes";
import { startChapterEarly } from "./chapter-early";
import { startNovelEarly } from "./novel-early";
import { queryClient } from "./query-client";

// Every page is its own chunk, so a reader downloads the code of the page they open (not the editor, the
// dashboard or the contests). AppRouter shows a placeholder while a chunk loads; main.jsx reloads the page
// once if a chunk from an older deploy is gone.
const AuthFailure = lazy(() => import("../pages/auth/auth-failed"));
const AuthSuccess = lazy(() => import("../pages/auth/auth-successful"));
const ChangePasswordPage = lazy(() => import("../pages/auth/change-password"));
const ForgotPasswordPage = lazy(() => import("../pages/auth/forgot-password"));
const LoginPage = lazy(() => import("../pages/auth/login"));
const RegisterPage = lazy(() => import("../pages/auth/register"));
const HomePage = lazy(() => import("../pages/home/page"));
const LandingPage = lazy(() => import("../pages/landing/page"));
const MetsardPage = lazy(() => import("../pages/authorsbenefits/page"));
const CreateNovelPage = lazy(() => import("../pages/novel/create"));
// The novel page asks for its novel (and preloads its cover, the LCP image) as soon as the route is known, while its
// code downloads (src/utils/novel-early.js).
const NovelPage = lazy(() => {
  // Not when the novel is cached already (coming from its chapter or supporters): the page asks nothing then.
  startNovelEarly({ win: window, doc: document, isCached: (slug) => queryClient.getQueryData(["novel", slug]) !== undefined });
  return import("../pages/novel/page");
});
// The reader asks for its novel and chapter as soon as the route is known (src/utils/chapter-early.js), from what the
// app has cached: coming from the novel page, only the chapter is asked for. On a first load index.html's early script
// has started them already, and they are reused.
const ChapterReaderPage = lazy(() => {
  startChapterEarly({
    win: window,
    doc: document,
    novelOf: (slug) => queryClient.getQueryData(["novel", slug]),
    chapterCached: (novelId, chapterId) => queryClient.getQueryData(["novel", novelId, "chapter", chapterId]) !== undefined,
    listCached: (novelId) => queryClient.getQueryData(["novel", novelId, "chapters"]) !== undefined,
  });
  return import("../pages/novel/reader/ReaderPage");
});
const NovelLeaderboardPage = lazy(() => import("../pages/novel/leaderboard"));
const NovelSupportersPage = lazy(() => import("../pages/novel/supporters"));
const NovelWikipediaPage = lazy(() => import("../pages/novel/wikipedia"));
const EntityDetailsPage = lazy(() => import("../pages/novel/entity-details"));
const EntityEditPage = lazy(() => import("../pages/novel/entity-edit"));
const ProfilePage = lazy(() => import("../pages/profile/page"));
const SettingsPage = lazy(() => import("../pages/profile/settings"));
const DeleteAccountPage = lazy(() => import("../pages/profile/delete-account"));
const BadgesPage = lazy(() => import("../pages/badges/page"));
const MemberBadgesPage = lazy(() => import("../pages/badges/member"));
const FramesPage = lazy(() => import("../pages/frames/page"));
const LegalPage = lazy(() => import("../pages/legal/page"));
const AndroidBetaPage = lazy(() => import("../pages/android/page"));
const ReadingListPage = lazy(() => import("../pages/profile/ReadingListPage"));
const LibraryPage = lazy(() => import("../pages/profile/LibraryPage"));
const SearchPage = lazy(() => import("../pages/search/page"));
const LeaderboardPage = lazy(() => import("../pages/leaderboard/page"));
const NotificationsPage = lazy(() => import("../pages/notifications/page"));
const EditWorkPage = lazy(() => import("../pages/work/edit"));
const WorkDashboardPage = lazy(() => import("../pages/work/dashboard"));
const ChapterEditorPage = lazy(() => import("../pages/work/chapter-editor"));
const GenrePage = lazy(() => import("../pages/genre/GenrePage"));
const CompletedPage = lazy(() => import("../pages/completed/page"));
const HelpCenterPage = lazy(() => import("../pages/help/page"));
const HelpArticlePage = lazy(() => import("../pages/help/article"));
const EarningsPage = lazy(() => import("../pages/earnings/page"));
const WekipeidaTutorial = lazy(() => import("../pages/wekipeida/page"));
const ReportsPage = lazy(() => import("../pages/admin/reports/page"));
const AdminBadgesPage = lazy(() => import("../pages/admin/badges/page"));
const AdminFramesPage = lazy(() => import("../pages/admin/frames/page"));
const GlobalNotFoundPage = lazy(() => import("../pages/not-found/page"));
const ImSpecialContestPage = lazy(() => import("../pages/contests/im-special"));
const JudgingCriteriaPage = lazy(() => import("../pages/contests/judging-criteria"));
const WinningRulesPage = lazy(() => import("../pages/contests/winning-rules"));
const ImportantNotesPage = lazy(() => import("../pages/contests/important-notes"));

// Each route names its shell (docs/design/web-design-system.md §12; AppRouter groups the routes under these layout
// routes): "standard" (site header, footer, bottom nav), "reader" (the chapter reader's own bars), "auth" (the sign-in
// pages: logo, back, legal links), "studio" (the writer studio's header) or "bare" (no shell: the dev style guide).
// Every page follows the site theme (Phase 7 removed the forcing of unmigrated pages to dark).
const routes = [
  // auth
  {
    url: "/login",
    layout: "auth",
    component: <LoginPage />,
  },
  {
    url: "/register",
    layout: "auth",
    component: <RegisterPage />,
  },
  {
    url: "/forgot-password",
    layout: "auth",
    component: <ForgotPasswordPage />,
  },
  {
    url: "/change-password",
    layout: "auth",
    component: <ChangePasswordPage />,
  },
  {
    url: "/auth/success",
    layout: "auth",
    component: <AuthSuccess />,
  },
  {
    url: "/auth/error",
    layout: "auth",
    component: <AuthFailure />,
  },

  // pages
  {
    url: HOME_PATH,
    layout: "standard",
    component: <HomePage />,
  },
  {
    url: ABOUT_PATH,
    layout: "standard",
    component: <CanonicalRedirect to={ABOUT_PATH}><LandingPage /></CanonicalRedirect>,
  },
  {
    url: "/home",
    layout: "standard",
    component: <CanonicalRedirect to={HOME_PATH} />,
  },
  {
    url: "/home/",
    layout: "standard",
    component: <CanonicalRedirect to={HOME_PATH} />,
  },
  {
    url: "/about/",
    layout: "standard",
    component: <CanonicalRedirect to={ABOUT_PATH}><LandingPage /></CanonicalRedirect>,
  },
  {
    url: "/authorsbenefits",
    layout: "standard",
    component: <MetsardPage />,
  },
  {
    url: "/library",
    layout: "standard",
    component: <LibraryPage />,
  },
  {
    url: "/leaderboard",
    layout: "standard",
    component: <LeaderboardPage />,
  },
  {
    url: "/notifications",
    layout: "standard",
    component: <NotificationsPage />,
  },
  {
    url: "/search",
    layout: "standard",
    component: <SearchPage />,
  },
  {
    url: "/profile/:username",
    layout: "standard",
    component: <ProfilePage />,
  },
  {
    url: "/settings",
    layout: "standard",
    component: <SettingsPage />,
  },
  // Account deletion: what it does, and the form for a signed-in member. Google Play lists this URL.
  {
    url: "/delete-account",
    layout: "standard",
    component: <DeleteAccountPage />,
  },
  // The legal pages, public: Google Play, the Google sign-in consent screen and the app link them. The texts are the
  // owner's (src/content/legal); the SEO worker serves the same pages to crawlers.
  {
    url: "/privacy",
    layout: "standard",
    component: <LegalPage pageKey="privacy" />,
  },
  {
    url: "/terms",
    layout: "standard",
    component: <LegalPage pageKey="terms" />,
  },
  {
    url: "/guidelines",
    layout: "standard",
    component: <LegalPage pageKey="guidelines" />,
  },
  // Join the Android beta (closed testing on Google Play). The site banner links here; the SEO worker serves the same
  // page to crawlers.
  {
    url: "/android",
    layout: "standard",
    component: <AndroidBetaPage />,
  },
  // The member's badges, and what another member has earned: only while GET /api/app/config says there are badges; before
  // that, both show the page of an address that isn't there.
  {
    url: "/badges",
    layout: "standard",
    component: <BadgesPage />,
  },
  {
    url: "/profile/:username/badges",
    layout: "standard",
    component: <MemberBadgesPage />,
  },
  // The shop of avatar frames, for guests too: only while GET /api/app/config says there are frames, as the badges.
  {
    url: "/frames",
    layout: "standard",
    component: <FramesPage />,
  },
  {
    url: "/profile/:username/list/:listId",
    layout: "standard",
    component: <ReadingListPage />,
  },
  {
    url: "/reading-list/:listId",
    layout: "standard",
    component: <ReadingListPage />,
  },
  {
    url: "/novel/:novelSlug",
    layout: "standard",
    component: <NovelPage />,
  },
  {
    url: "/novel/:novelSlug/leaderboard",
    layout: "standard",
    component: <NovelLeaderboardPage />,
  },
  {
    url: "/novel/:novelSlug/supporters",
    layout: "standard",
    component: <NovelSupportersPage />,
  },
  {
    url: "/novel/:novelId/wikipedia",
    layout: "standard",
    component: <NovelWikipediaPage />,
  },
  {
    url: "/novel/:novelId/wikipedia/:entityId/edit",
    layout: "studio",
    component: <EntityEditPage />,
  },
  {
    url: "/novel/:novelId/wikipedia/:entityId",
    layout: "standard",
    component: <EntityDetailsPage />,
  },
  {
    url: "/novel/:novelSlug/chapter/:chapterId",
    layout: "reader",
    component: <ChapterReaderPage />,
  },
  {
    url: "/novel/create",
    layout: "studio",
    component: <CreateNovelPage />,
  },
  {
    url: "/genre/:genreSlug",
    layout: "standard",
    component: <GenrePage />,
  },
  // «روايات مكتملة»: src/content/completed-page.js (its PATH)
  {
    url: "/completed",
    layout: "standard",
    component: <CompletedPage />,
  },
  {
    url: "/dashboard/works",
    layout: "studio",
    component: <WorkDashboardPage />,
  },
  {
    url: "/dashboard/works/:workId/edit",
    layout: "studio",
    component: <EditWorkPage />,
  },
  {
    url: "/dashboard/works/:workId/chapters/:chapterId/edit",
    layout: "studio",
    component: <ChapterEditorPage />,
  },
  {
    url: "/dashboard/works/:workId/chapters/new",
    layout: "studio",
    component: <ChapterEditorPage />,
  },
  {
    url: "/help",
    layout: "standard",
    component: <HelpCenterPage />,
  },
  {
    url: "/help/article/:articleId",
    layout: "standard",
    component: <HelpArticlePage />,
  },
  {
    url: "/earnings",
    layout: "standard",
    component: <EarningsPage />,
  },
  {
    url: "/metwekpeida",
    layout: "standard",
    component: <WekipeidaTutorial />,
  },
  // Contests - Individual competition pages at /contests/{slug}
  {
    url: "/contests/im-special",
    layout: "standard",
    component: <ImSpecialContestPage />,
  },
  // Contests - Shared pages (judging criteria, winning rules, important notes)
  {
    url: "/contests/judging-criteria",
    layout: "standard",
    component: <JudgingCriteriaPage />,
  },
  {
    url: "/contests/winning-rules",
    layout: "standard",
    component: <WinningRulesPage />,
  },
  {
    url: "/contests/important-notes",
    layout: "standard",
    component: <ImportantNotesPage />,
  },
  // For the site's admins; whoever the API refuses gets the page below. Pages answers it 404, as any address that isn't
  // there (scripts/app-shell.mjs).
  {
    url: "/admin/reports",
    layout: "standard",
    component: <ReportsPage />,
  },
  {
    url: "/admin/badges",
    layout: "standard",
    component: <AdminBadgesPage />,
  },
  {
    url: "/admin/frames",
    layout: "standard",
    component: <AdminFramesPage />,
  },
  // 404 catch-all route - must be last
  {
    url: "*",
    layout: "standard",
    component: <GlobalNotFoundPage />,
  },
];

// Dev only: the /__ui style guide of the src/ui primitives (docs/design/web-design-system.md §17), and /__shell, a
// page on the tokens inside each layout shell, to review the shell alone in both themes. Vite replaces
// import.meta.env.DEV with false in a production build, so this block, the routes and their chunks are not in dist/.
if (import.meta.env.DEV) {
  const StyleGuidePage = lazy(() => import("../ui/styleguide/StyleGuidePage"));
  const ShellPreviewPage = lazy(() => import("../ui/styleguide/ShellPreviewPage"));
  routes.splice(
    routes.length - 1,
    0,
    { url: "/__ui", layout: "bare", component: <StyleGuidePage /> },
    { url: "/__shell", layout: "standard", component: <ShellPreviewPage /> },
    { url: "/__shell/studio", layout: "studio", component: <ShellPreviewPage layout="studio" /> },
    { url: "/__shell/auth", layout: "auth", component: <ShellPreviewPage layout="auth" /> }
  );
}

export default routes;
