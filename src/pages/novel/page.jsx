import "../../locale/novel";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useGetEntities } from "../../hooks/entity/useGetEntities";
import { useDeleteReview } from "../../hooks/novel/useDeleteReview";
import { useGetNovelChapters } from "../../hooks/novel/useGetNovelChapters";
import { useGetNovelPrivilege } from "../../hooks/novel/useGetNovelPrivilege";
import { useGetNovelReadingProgress } from "../../hooks/novel/useGetNovelReadingProgress";
import { useNovelDetails } from "../../hooks/novel/useNovelDetails";
import { useOldSlugRedirect } from "../../hooks/novel/useOldSlugRedirect";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Breadcrumbs from "../../ui/Breadcrumbs";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Container from "../../ui/Container";
import Tabs from "../../ui/Tabs";
import NovelCover from "../../ui/novel/NovelCover";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { displayNovelTitle, SITE_URL } from "../../utils/seo";
import { latestChapterDate } from "../../utils/chapter-date";
import { coverThumbnailUrl } from "../../utils/cover-image";
import { hasRealWikiName } from "../../utils/wiki-pages";
import ChaptersPanel from "./details/ChaptersPanel";
import CoverBackdrop from "./details/CoverBackdrop";
import DownloadFaq from "./details/DownloadFaq";
import NovelActions from "./details/NovelActions";
import NovelHeading from "./details/NovelHeading";
import NovelMeta from "./details/NovelMeta";
import NovelShelves from "./details/NovelShelves";
import { NovelLoadError, NovelNotFound, NovelPageSkeleton } from "./details/NovelStates";
import NovelSummary from "./details/NovelSummary";
import ReviewsPanel from "./details/ReviewsPanel";
import SupportPanel from "./details/SupportPanel";
import WikiPanel from "./details/WikiPanel";
import { hasChapters, isFreeNovel, novelBreadcrumbs, readTarget } from "./details/novel-page";

// The sheets load when first opened: the page's own code stays small (its first screen needs none of them).
const AddNovelToReadingListModal = lazy(() => import("../../components/novel/AddNovelToReadingListModal"));
const AuthRequiredModal = lazy(() => import("../../components/common/AuthRequiredModal"));
const ReportModal = lazy(() => import("../../components/common/ReportModal"));
const ReviewModal = lazy(() => import("../../components/novel/ReviewModal"));
const SendGiftModal = lazy(() => import("../../components/novel/SendGiftModal"));
const ShareModal = lazy(() => import("../../components/common/ShareModal"));
const UnlockPrivilegeModal = lazy(() => import("../../components/novel/UnlockPrivilegeModal"));

// The wiki entries the tab shows (and whether there is a tab at all).
const WIKI_PREVIEW = 12;

/** `open` once true stays true: a sheet is rendered from its first opening on, so it can animate closed. */
const useOpened = (open) => {
  const [opened, setOpened] = useState(Boolean(open));
  if (open && !opened) setOpened(true);
  return opened;
};

/**
 * False until the browser is first idle after the page has rendered: the sections under the first screen (the support
 * panels, the shelves) render then, with their requests, so the first render is smaller (a shorter long task) and their
 * data doesn't compete with the cover. On a wide screen the support column is beside the header and fills in a moment
 * later in its own column, moving nothing else.
 */
const useIdle = () => {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(() => setIdle(true), { timeout: 1000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(() => setIdle(true), 100);
    return () => clearTimeout(id);
  }, []);
  return idle;
};

/** A lazily loaded sheet, rendered from its first opening on. */
const LazySheet = ({ open, children }) => {
  const opened = useOpened(open);
  return opened ? <Suspense fallback={null}>{children}</Suspense> : null;
};

/**
 * The novel page (docs/design/page-inventory.md Phase 1B; the app's novel screen). Loads the novel by its slug; a slug
 * the API doesn't know may be a renamed novel's old one (useOldSlugRedirect replaces the address with the current
 * one); otherwise the not-found view, noindex.
 */
const NovelPage = () => {
  const { novelSlug } = useParams();
  const details = useNovelDetails(novelSlug);
  const missing = details.error?.status === 404 || details.error?.status === 400;
  const renamed = useOldSlugRedirect({ slug: novelSlug, missing });

  if (details.isPending || renamed.checking) return <NovelPageSkeleton />;
  if (missing) return <NovelNotFound />;
  if (details.error || !details.data) {
    return <NovelLoadError error={details.error} onRetry={() => details.refetch()} retrying={details.isFetching} />;
  }
  return <NovelDetails key={details.data.id} novel={details.data} />;
};

/**
 * One novel: the blurred cover behind the header, the breadcrumbs, the cover (the LCP image: eager, high priority,
 * preloaded by startNovelEarly), the heading (the h1), the actions, the story, the tabs (chapters, reviews, the wiki
 * when it has entries), the download question, the supporters and recent gifts, and the shelves of other novels.
 * Phones: one column in that order. From lg: the cover and actions at the start (240), the rest beside them; from xl
 * the support panels in a third column (280). Every sheet keeps its old props and API calls.
 */
const NovelDetails = ({ novel }) => {
  const { t } = useTranslation();
  const coverBox = useRef(null);
  const idle = useIdle();
  const me = useGetLoggedInUser();
  const member = me.data?.id ? me.data : null;
  const isAuthor = Boolean(member) && member.id === novel.author?.id;

  const chaptersQuery = useGetNovelChapters(novel.id);
  const chapters = chaptersQuery.data ?? [];
  const chaptersLoaded = Array.isArray(chaptersQuery.data);
  const { data: progress } = useGetNovelReadingProgress(novel.id);
  const hasLocked = chapters.some((chapter) => chapter.isLocked);
  const { data: privilegeData } = useGetNovelPrivilege(novel.id, hasLocked);
  const privilege = privilegeData?.isEnabled ? privilegeData : null;
  const wiki = useGetEntities(novel.id, { pageNumber: 1, pageSize: WIKI_PREVIEW });
  const wikiEntries = (wiki.data?.items ?? []).filter((entry) => hasRealWikiName(entry.name));
  const wikiTotal = Number(wiki.data?.totalItemsCount) || wikiEntries.length;
  const { mutate: deleteReview, isPending: deletingReview } = useDeleteReview();

  const [tab, setTab] = useState("chapters");
  // Why a guest is asked to sign in; kept while the sheet closes.
  const [auth, setAuth] = useState({ open: false, action: "" });
  const [addToListOpen, setAddToListOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reviewsDeleted, setReviewsDeleted] = useState(0);
  const [reportTarget, setReportTarget] = useState(null);

  const target = readTarget(chapters, progress);
  const chapterCount = chaptersLoaded ? chapters.length : Number(novel.chapterCount) || 0;
  const free = chaptersLoaded && isFreeNovel(chapters);
  const indexable = hasChapters(novel, chapters, chaptersLoaded);
  const shareUrl = `${SITE_URL}/novel/${novel.slug}`;

  const askToSignIn = (action) => setAuth({ open: true, action });
  const needsMember = (action, open) => () => {
    if (member) open();
    else askToSignIn(action);
  };
  const addToList = needsMember(t("novel.auth.addToList"), () => setAddToListOpen(true));
  const gift = needsMember(t("novel.auth.gift"), () => setGiftOpen(true));
  const writeReview = needsMember(t("novel.auth.review"), () => setReviewOpen(true));
  const subscribe = needsMember(t("novel.auth.subscribe"), () => setUnlockOpen(true));
  const report = (what) => setReportTarget(what);

  // The system's share sheet where there is one (phones), else the share sheet with the links and «نسخ الرابط».
  const share = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        const title = displayNovelTitle(novel.title);
        await navigator.share({ title, text: t("novel.shareText", { title }), url: shareUrl });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    setShareOpen(true);
  };

  const actions = {
    novel,
    target,
    chaptersLoading: chaptersQuery.isPending,
    isAuthor,
    onAddToList: addToList,
    onGift: gift,
    onShare: share,
    onReport: () => report({ type: "Novel", id: novel.id }),
  };

  // The same list while its counts are the same: Tabs measures its indicator whenever its items change, and a new list
  // on every render (each answer that arrives) made it lay the page out again each time.
  const chapterTotal = chaptersLoaded ? chapters.length : undefined;
  const reviewTotal = Number(novel.reviewCount) || 0;
  const wikiShown = wikiEntries.length ? wikiTotal : 0;
  const tabs = useMemo(
    () => [
      { value: "chapters", label: t("novel.tabs.chapters"), count: chapterTotal },
      { value: "reviews", label: t("novel.tabs.reviews"), count: reviewTotal },
      ...(wikiShown ? [{ value: "wiki", label: t("novel.tabs.wiki"), count: wikiShown }] : []),
    ],
    [t, chapterTotal, reviewTotal, wikiShown]
  );
  const selectedTab = tabs.some((item) => item.value === tab) ? tab : "chapters";

  return (
    <>
      <NovelMeta
        novel={novel}
        chapters={chaptersLoaded ? chapters : undefined}
        chaptersPending={chaptersQuery.isPending}
        free={free}
        indexable={indexable}
      />
      <div className="relative isolate">
        <CoverBackdrop coverBox={coverBox} src={novel.coverImageUrl} />
        <Container className="pt-4 lg:pt-6">
          <Breadcrumbs items={novelBreadcrumbs(novel, { genreLabel: (genre) => t("novel.breadcrumbGenre", { genre }) })} />
          <div className="mt-6 flex flex-col gap-7 lg:mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10 lg:gap-y-10 xl:grid-cols-[15rem_minmax(0,1fr)_17.5rem]">
            <div className="flex flex-col items-center gap-6 lg:sticky lg:top-24">
              <div ref={coverBox} className="w-36 lg:w-60">
                <NovelCover src={novel.coverImageUrl} title={novel.title} sizes={COVER_SIZES.hero} priority className="w-full" />
              </div>
              <NovelActions {...actions} className="hidden lg:flex" />
            </div>

            <div className="flex min-w-0 flex-col gap-7 lg:gap-8">
              <NovelHeading
                novel={novel}
                chapterCount={chapterCount}
                lastUpdate={chaptersLoaded ? latestChapterDate(chapters) : null}
                updatePending={chaptersQuery.isPending}
              />
              <NovelActions {...actions} className="flex md:mx-auto md:max-w-md lg:hidden" />
              <NovelSummary summary={novel.summary} />
              <Tabs label={t("novel.tabs.label")} items={tabs} value={selectedTab} onChange={setTab}>
                {(value) =>
                  value === "reviews" ? (
                    <ReviewsPanel
                      novel={novel}
                      member={member}
                      isAuthor={isAuthor}
                      onWrite={writeReview}
                      onAuthRequired={askToSignIn}
                      onDelete={() => setDeleteOpen(true)}
                      onReport={report}
                      deleted={reviewsDeleted}
                    />
                  ) : value === "wiki" ? (
                    <WikiPanel novel={novel} entries={wikiEntries} total={wikiTotal} />
                  ) : (
                    <ChaptersPanel
                      novel={novel}
                      query={chaptersQuery}
                      progress={progress}
                      privilege={privilege}
                      isAuthor={isAuthor}
                      onSubscribe={subscribe}
                    />
                  )
                }
              </Tabs>
              <DownloadFaq novel={novel} free={free} />
            </div>

            <aside aria-label={t("novel.support.label")} className="lg:col-start-2 xl:col-start-3 xl:row-start-1">
              {idle && <SupportPanel novel={novel} member={member} isAuthor={isAuthor} onGift={gift} onReport={report} />}
            </aside>
          </div>
          {idle && <NovelShelves novel={novel} className="mt-10 lg:mt-16" />}
        </Container>
      </div>

      <LazySheet open={auth.open}>
        <AuthRequiredModal
          isOpen={auth.open}
          onClose={() => setAuth((current) => ({ ...current, open: false }))}
          action={auth.action}
        />
      </LazySheet>
      <LazySheet open={addToListOpen}>
        <AddNovelToReadingListModal
          isOpen={addToListOpen}
          onClose={() => setAddToListOpen(false)}
          novelId={novel.id}
          novelTitle={novel.title}
        />
      </LazySheet>
      <LazySheet open={giftOpen}>
        <SendGiftModal isOpen={giftOpen} onClose={() => setGiftOpen(false)} novelTitle={novel.title} novelId={novel.id} />
      </LazySheet>
      <LazySheet open={shareOpen}>
        <ShareModal
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
          title={novel.title}
          description={novel.summary}
          imageUrl={coverThumbnailUrl(novel.coverImageUrl)}
          shareUrl={shareUrl}
          itemType="novel"
        />
      </LazySheet>
      <LazySheet open={reviewOpen}>
        <ReviewModal isOpen={reviewOpen} onClose={() => setReviewOpen(false)} novelTitle={novel.title} novelId={novel.id} />
      </LazySheet>
      {privilege && (
        <LazySheet open={unlockOpen}>
          <UnlockPrivilegeModal
            isOpen={unlockOpen}
            onClose={() => setUnlockOpen(false)}
            privilegeCost={privilege.subscriptionCost}
            lockedChaptersCount={privilege.lockedChaptersCount}
            novelId={novel.id}
          />
        </LazySheet>
      )}
      <LazySheet open={Boolean(reportTarget)}>
        <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
      </LazySheet>
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() =>
          deleteReview(novel.id, {
            onSuccess: () => {
              setDeleteOpen(false);
              // The «⋮» that opened this leaves with the review: ReviewsPanel moves focus on (not to <body>).
              setReviewsDeleted((count) => count + 1);
            },
          })
        }
        destructive
        loading={deletingReview}
        title={t("novel.reviews.deleteTitle")}
        message={t("novel.reviews.deleteMessage")}
        confirmLabel={t("novel.reviews.delete")}
      />
    </>
  );
};

export default NovelPage;
