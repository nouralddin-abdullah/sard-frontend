import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../../constants/token-key";
import { useGetNovelChapters } from "../../../hooks/novel/useGetNovelChapters";
import { useGetNovelPrivilege } from "../../../hooks/novel/useGetNovelPrivilege";
import { useTrackReadingProgress } from "../../../hooks/novel/useTrackReadingProgress";
import { useGetLoggedInUser } from "../../../hooks/user/useGetLoggedInUser";
import Anchor from "../../../ui/Anchor";
import useMediaQuery, { WIDE, supportsPopover } from "../../../ui/useMediaQuery";
import { coverThumbnailUrl } from "../../../utils/cover-image";
import { htmlToText } from "../../../utils/safe-html";
import { paragraphPreviewText } from "../../../utils/chapter-paragraphs";
import ChapterText from "./ChapterText";
import EndOfChapterCard from "./EndOfChapterCard";
import LockedChapter from "./LockedChapter";
import ReaderBottomBar from "./ReaderBottomBar";
import ReaderMeta from "./ReaderMeta";
import ReaderTopBar from "./ReaderTopBar";
import {
  chapterCanonical,
  chapterHref,
  chapterNeighbours,
  isLockedForReader,
  isPageTap,
  mayTurnPage,
  novelHref,
  openedFromLink,
  pageTurn,
  chapterComments,
} from "./reader";
import useBackClosesPanels from "./useBackClosesPanels";
import useReaderBars from "./useReaderBars";

// What the first screen doesn't need loads when first opened: the reader's own chunk stays small.
const ReaderSettings = lazy(() => import("./ReaderSettings"));
const ChapterListPanel = lazy(() => import("./ChapterListPanel"));
const CommentsPanel = lazy(() => import("./comments/CommentsPanel"));
const AuthRequiredModal = lazy(() => import("../../../components/common/AuthRequiredModal"));
const UnlockPrivilegeModal = lazy(() => import("../../../components/novel/UnlockPrivilegeModal"));
const SendGiftModal = lazy(() => import("../../../components/novel/SendGiftModal"));
const AddNovelToReadingListModal = lazy(() => import("../../../components/novel/AddNovelToReadingListModal"));
const ShareModal = lazy(() => import("../../../components/common/ShareModal"));
const ReaderSimilarNovels = lazy(() => import("./ReaderSimilarNovels"));

/** `open` once true stays true: a panel is rendered from its first opening on, so it can animate closed. */
const useOpened = (open) => {
  const [opened, setOpened] = useState(Boolean(open));
  if (open && !opened) setOpened(true);
  return opened;
};

const LazyPanel = ({ open, children }) => {
  const opened = useOpened(open);
  return opened ? <Suspense fallback={null}>{children}</Suspense> : null;
};

// How far before the end of the chapter «روايات مشابهة» starts loading: about a screen, so it is there when she gets there.
const SIMILAR_MARGIN = "800px 0px";

/**
 * «روايات مشابهة» after the end card (ReaderSimilarNovels), loaded once the end of the chapter comes within a screen of
 * view: its code and its requests wait until then, so they never compete with the chapter's text. Without
 * IntersectionObserver it loads at once.
 */
const SimilarNearEnd = ({ novel, chapterId }) => {
  const marker = useRef(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver !== "function");
  useEffect(() => {
    const element = marker.current;
    if (near || !element) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: SIMILAR_MARGIN }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  return (
    <div ref={marker}>
      {near && (
        <Suspense fallback={null}>
          <ReaderSimilarNovels novel={novel} chapterId={chapterId} />
        </Suspense>
      )}
    </div>
  );
};

// The time she must stay on a chapter before it counts as where she stopped (as before: a quick look isn't reading).
const PROGRESS_DELAY_MS = 3000;

/**
 * Sends her reading position (POST /api/library/track-progress/{chapterId}, as before) once she has stayed on a chapter
 * she can read for a few seconds; signed-in readers only. A chapter locked for her wasn't read.
 */
const useTrackProgress = (chapter, readable) => {
  const { mutate } = useTrackReadingProgress();
  const mutateRef = useRef(mutate);
  useEffect(() => {
    mutateRef.current = mutate;
  }, [mutate]);
  useEffect(() => {
    if (!readable || !Cookies.get(TOKEN_KEY)) return undefined;
    const timer = setTimeout(() => mutateRef.current(chapter.id), PROGRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [chapter.id, readable]);
};

/**
 * One chapter on screen (docs/design/page-inventory.md Phase 1C; design system §6 and §12 «Reader»): its head tags,
 * the top bar, the chapter title (the page's one h1) with the novel and the author under it, the text or the locked
 * page, the end-of-chapter card, three similar novels (loaded near the end) and the bottom bar. The chapter list (a sheet on phones, the start drawer from 1024),
 * the reading settings (a sheet on phones, a popover from 768), the comments (a sheet, the end drawer from 1024) and
 * the sign-in, subscribe, gift, add-to-list and share sheets open over it. Keyboard: the arrows turn to the previous or
 * next chapter where they aren't someone else's; Escape closes what is open and, in focus mode, brings the bars back.
 */
const ReaderView = ({ novel, chapter, chapterKey, settings, onSettingsChange, theme }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const me = useGetLoggedInUser();
  const member = me.data?.id ? me.data : null;
  const isAuthor = Boolean(member) && member.id === novel.author?.id;

  const chaptersQuery = useGetNovelChapters(novel.id);
  const chapters = useMemo(() => chaptersQuery.data ?? [], [chaptersQuery.data]);
  // Next and previous come from the list (the API's nextChapterSlug can't open a chapter: the address takes its id).
  // Until it is here nothing is said about them; a failure, or no connection (the request waits), offers a retry.
  const listState = chaptersQuery.data
    ? "ready"
    : chaptersQuery.isError || chaptersQuery.fetchStatus === "paused"
      ? "failed"
      : "loading";
  const { index, position, previous, next } = chapterNeighbours(chapters, chapter.id);
  const listed = index >= 0 ? chapters[index] : null;
  const locked = isLockedForReader(chapter);
  const hasLocked = locked || chapters.some((item) => item.isLocked);
  const { data: privilegeData } = useGetNovelPrivilege(novel.id, hasLocked);
  const privilege = privilegeData?.isEnabled ? privilegeData : null;
  const subscribed = Boolean(privilege?.isSubscribed);
  const lockedOf = useCallback((item) => Boolean(item?.isLocked) && !subscribed && !isAuthor, [subscribed, isAuthor]);
  const hrefOf = useCallback((item) => chapterHref(novel.slug, item.id), [novel.slug]);
  const comments = chapterComments(chapter);

  useTrackProgress(chapter, !locked);

  // What is open over the page.
  const [listOpen, setListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thread, setThread] = useState({ open: false, paragraph: null });
  const [auth, setAuth] = useState({ open: false, action: "" });
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [addToListOpen, setAddToListOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const panelOpen = listOpen || settingsOpen || thread.open || auth.open || unlockOpen || giftOpen || addToListOpen || shareOpen;

  const topBar = useRef(null);
  const bottomBar = useRef(null);
  const barsRef = useMemo(() => ({ get current() { return [topBar.current, bottomBar.current]; } }), []);
  const bars = useReaderBars({ focusMode: settings.focusMode, paused: panelOpen, barsRef });
  const [activeId, setActiveId] = useState(null);
  const settingsButton = useRef(null);
  const settingsClosedAt = useRef(0);

  const askToSignIn = (action) => setAuth({ open: true, action });
  const needsMember = (action, open) => () => {
    if (member) open();
    else askToSignIn(action);
  };
  // The early-access gate (a locked chapter never opens directly): sign in first, then the subscription sheet. Without
  // early-access details from the API (they failed, or are still on their way) the chapter itself opens: its page says
  // it is locked and why.
  const openUnlock = (item) =>
    needsMember(t("reader.auth.read"), () => {
      if (privilege) setUnlockOpen(true);
      else if (item) navigate(chapterHref(novel.slug, item.id));
    })();
  const onLockedChapter = openUnlock;
  const openGift = needsMember(t("novel.auth.gift"), () => setGiftOpen(true));
  const openAddToList = needsMember(t("novel.auth.addToList"), () => setAddToListOpen(true));

  const openComments = useCallback((paragraph = null) => setThread({ open: true, paragraph }), []);

  // Back closes what is open over the page (useBackClosesPanels). The settings take an entry only as a sheet (phones):
  // from 768 they are a popover over a page that stays in use, and Back leaves as it does elsewhere.
  const settingsSheet = !(useMediaQuery(WIDE) && supportsPopover);
  const openOverPage = thread.open
    ? { name: "comments", paragraphId: thread.paragraph?.id ?? null }
    : listOpen
      ? { name: "list" }
      : settingsOpen && settingsSheet
        ? { name: "settings" }
        : auth.open || unlockOpen || giftOpen || addToListOpen || shareOpen
          ? { name: "dialog" }
          : null;
  const closeAll = () => {
    setListOpen(false);
    setSettingsOpen(false);
    setThread((current) => ({ ...current, open: false }));
    setAuth((current) => ({ ...current, open: false }));
    setUnlockOpen(false);
    setGiftOpen(false);
    setAddToListOpen(false);
    setShareOpen(false);
  };
  const reopen = ({ name, paragraphId }) => {
    if (name === "list") setListOpen(true);
    else if (name === "settings") setSettingsOpen(true);
    else if (name === "comments") {
      const paragraph = paragraphId ? (chapter.paragraphs ?? []).find((item) => String(item.id) === String(paragraphId)) : null;
      openComments(paragraph ?? null);
    }
  };
  useBackClosesPanels(openOverPage, closeAll, reopen);
  const onParagraphComment = useCallback((paragraph) => openComments(paragraph), [openComments]);

  const shareUrl = chapterCanonical(novel.slug, chapter.id);
  const share = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: chapter.title,
          text: t("reader.shareText", { chapter: chapter.title, novel: novel.title }),
          url: shareUrl,
        });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    setShareOpen(true);
  };

  const goTo = useCallback(
    (item) => {
      if (!item) return;
      if (lockedOf(item)) onLockedChapter(item);
      else navigate(hrefOf(item));
    },
    [lockedOf, onLockedChapter, navigate, hrefOf]
  );

  // A link to a paragraph's comments (?p=, a notification) or the chapter's (?comments): scroll to the paragraph under
  // the top bar and open its thread, once.
  useEffect(() => {
    const target = openedFromLink(location.search, chapter.paragraphs);
    if (!target) return;
    // After the app's scroll to the top of a new address (ScrollToTop runs after this view's first effects).
    const frame = requestAnimationFrame(() => {
      if (target.type === "paragraph") {
        const element = document.querySelector(`[data-paragraph-id="${CSS.escape(String(target.paragraph.id))}"]`);
        if (element) window.scrollTo(0, Math.max(0, element.getBoundingClientRect().top + window.scrollY - 72));
      }
    });
    openComments(target.type === "paragraph" ? target.paragraph : null);
    return () => cancelAnimationFrame(frame);
    // Once per chapter: the address is not watched afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The arrows turn the page; Escape brings the bars back in focus mode.
  useEffect(() => {
    const onKeyDown = (event) => {
      // A sheet or a menu (a popover) has the keys while it is open, Escape included.
      if (panelOpen || event.defaultPrevented || document.querySelector('[popover="auto"]:popover-open')) return;
      if (event.key === "Escape") {
        if (settings.focusMode) bars.toggle();
        return;
      }
      if (!mayTurnPage(event)) return;
      const turn = pageTurn(event.key, document.documentElement.dir || "rtl");
      if (!turn) return;
      const target = turn === "next" ? next : previous;
      if (!target) return;
      event.preventDefault();
      goTo(target);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panelOpen, settings.focusMode, bars, next, previous, goTo]);

  // A tap on the text shows or hides the bars (the app's reader); the paragraph tapped shows its comment marker.
  const onPageClick = (event) => {
    if (!isPageTap(event, typeof window.getSelection === "function" ? window.getSelection() : null)) return;
    const showing = !bars.visible;
    bars.toggle();
    const paragraph = event.target.closest?.("[data-paragraph-id]");
    setActiveId(showing && paragraph ? paragraph.getAttribute("data-paragraph-id") : null);
  };

  const openSettings = () => {
    // A click on the button that light-dismissed the open popover must not open it again.
    if (Date.now() - settingsClosedAt.current < 300) return;
    setSettingsOpen(true);
  };

  const markersHidden = settings.focusMode && !bars.visible;
  const chapterTitle = chapter.title?.trim() || t("novel.untitledChapter");
  const author = novel.author;

  return (
    <>
      <ReaderMeta novel={novel} chapter={chapter} listed={listed} position={position} preloadFont={settings.font === "naskh"} />
      <ReaderTopBar
        novel={novel}
        chapter={chapter}
        member={Boolean(member)}
        visible={bars.visible}
        barRef={topBar}
        listOpen={listOpen}
        settingsOpen={settingsOpen}
        settingsButtonRef={settingsButton}
        onOpenList={() => setListOpen(true)}
        onOpenSettings={openSettings}
        onShare={share}
      />

      {/* The page: a tap shows or hides the bars. The bottom padding keeps the end card clear of the bottom bar. */}
      <article
        onClick={onPageClick}
        data-markers={markersHidden ? "hidden" : undefined}
        className="mx-auto w-full max-w-reader px-5 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pt-10"
      >
        <header className="sard-chapter-head sard-reading">
          <h1 className="sard-reading-title text-on-surface">{chapterTitle}</h1>
          <p className="mt-2 font-sans text-body-sm text-on-surface-variant">
            <Anchor href={novelHref(novel.slug)} className="relative text-on-surface hover:underline hit-target">
              {novel.title}
            </Anchor>
            {author?.displayName && (
              <>
                {" · "}
                {t("reader.by")}{" "}
                {author.userName ? (
                  <Anchor href={`/profile/${encodeURIComponent(author.userName)}`} rel="author" className="relative hover:underline hit-target">
                    <bdi>{author.displayName}</bdi>
                  </Anchor>
                ) : (
                  <bdi>{author.displayName}</bdi>
                )}
              </>
            )}
          </p>
        </header>

        {locked ? (
          <LockedChapter chapter={chapter} privilege={privilege} member={member} onSubscribe={() => openUnlock(null)} />
        ) : (
          <ChapterText
            chapter={chapter}
            activeId={activeId}
            openId={thread.open ? thread.paragraph?.id : null}
            onComment={onParagraphComment}
          />
        )}

        <EndOfChapterCard
          next={next}
          nextHref={next ? hrefOf(next) : undefined}
          nextLocked={lockedOf(next)}
          list={listState}
          onRetryList={() => chaptersQuery.refetch()}
          retryingList={chaptersQuery.isFetching}
          autoNext={settings.autoNext}
          paused={panelOpen}
          comments={comments}
          onNext={() => goTo(next)}
          onLockedNext={onLockedChapter}
          onComments={() => openComments(null)}
          onGift={openGift}
          onAddToList={openAddToList}
        />
        <SimilarNearEnd key={chapter.id} novel={novel} chapterId={chapter.id} />
      </article>

      <ReaderBottomBar
        visible={bars.visible}
        barRef={bottomBar}
        previous={previous}
        next={next}
        hrefOf={hrefOf}
        lockedOf={lockedOf}
        onLocked={onLockedChapter}
        comments={comments}
        commentsOpen={thread.open}
        onOpenComments={() => openComments(null)}
      />

      <LazyPanel open={listOpen}>
        <ChapterListPanel
          open={listOpen}
          onClose={() => setListOpen(false)}
          novel={novel}
          chapter={chapter}
          query={chaptersQuery}
          lockedOf={lockedOf}
          onLocked={onLockedChapter}
        />
      </LazyPanel>
      <LazyPanel open={settingsOpen}>
        <ReaderSettings
          open={settingsOpen}
          onClose={() => {
            settingsClosedAt.current = Date.now();
            setSettingsOpen(false);
          }}
          anchorRef={settingsButton}
          settings={settings}
          theme={theme}
          onChange={onSettingsChange}
        />
      </LazyPanel>
      <LazyPanel open={thread.open}>
        <CommentsPanel
          open={thread.open}
          onClose={() => setThread((current) => ({ ...current, open: false }))}
          chapterId={chapter.id}
          chapterQueryKey={chapterKey}
          novelAuthorId={novel.author?.id}
          paragraph={thread.paragraph}
          paragraphPreview={thread.paragraph ? paragraphPreviewText(thread.paragraph, htmlToText) : null}
          onAuthRequired={askToSignIn}
          onParagraphGone={() => {
            // The author changed or deleted the paragraph after this page loaded: close it and load the chapter again.
            setThread({ open: false, paragraph: null });
            queryClient.invalidateQueries({ queryKey: chapterKey });
          }}
        />
      </LazyPanel>

      <LazyPanel open={auth.open}>
        <AuthRequiredModal isOpen={auth.open} onClose={() => setAuth((current) => ({ ...current, open: false }))} action={auth.action} />
      </LazyPanel>
      {privilege && (
        <LazyPanel open={unlockOpen}>
          <UnlockPrivilegeModal
            isOpen={unlockOpen}
            onClose={() => setUnlockOpen(false)}
            privilegeCost={privilege.subscriptionCost}
            lockedChaptersCount={privilege.lockedChaptersCount}
            novelId={novel.id}
            onSubscribeSuccess={() => {
              // The sheet refreshes the privilege and the chapter list; the chapter that was locked loads its text too.
              queryClient.invalidateQueries({ queryKey: ["novel", novel.id, "chapter"] });
            }}
          />
        </LazyPanel>
      )}
      <LazyPanel open={giftOpen}>
        <SendGiftModal isOpen={giftOpen} onClose={() => setGiftOpen(false)} novelTitle={novel.title} novelId={novel.id} />
      </LazyPanel>
      <LazyPanel open={addToListOpen}>
        <AddNovelToReadingListModal isOpen={addToListOpen} onClose={() => setAddToListOpen(false)} novelId={novel.id} novelTitle={novel.title} />
      </LazyPanel>
      <LazyPanel open={shareOpen}>
        <ShareModal
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
          title={chapter.title}
          description={novel.title}
          imageUrl={coverThumbnailUrl(novel.coverImageUrl)}
          shareUrl={shareUrl}
          itemType="chapter"
        />
      </LazyPanel>
    </>
  );
};

export default ReaderView;
