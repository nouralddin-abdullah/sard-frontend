import "../../locale/library";
import "../../locale/readingLists";
import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Compass, LibraryBig } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetReadingHistoryPages } from "../../hooks/novel/useGetReadingHistory";
import { useRemoveFromLibrary } from "../../hooks/novel/useRemoveFromLibrary";
import { useSetNewChapterNotifications } from "../../hooks/novel/useSetNewChapterNotifications";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import PageHeader from "../../ui/PageHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { errorMessage } from "../../ui/error-message";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";
import ContinueCard from "./library/ContinueCard";
import LibraryRow from "./library/LibraryRow";
import { continueFirst, uniqueEntries } from "./library/library-items";

// The add-to-list sheet loads when she first opens it.
const AddNovelToReadingListModal = lazy(() => import("../../components/novel/AddNovelToReadingListModal"));

const PAGE_SIZE = 20;

/** The page's shape while the first page loads: the continue card, then rows. */
const LibrarySkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-7 lg:gap-10">
    <span className="flex flex-col">
      <Skeleton variant="text" className="mb-3 w-32 text-title-md lg:text-title-lg" />
      <span className="flex gap-4 rounded-card bg-surface-container p-4 lg:gap-5 lg:p-5">
        <Skeleton variant="cover" className="w-24 shrink-0 lg:w-28" />
        <span className="flex flex-1 flex-col gap-2">
          <Skeleton variant="text" className="w-3/5 text-title-md" />
          <Skeleton variant="text" className="w-2/5 text-body-sm" />
          <Skeleton variant="text" className="w-4/5 text-body-md" />
          <Skeleton className="mt-3 h-12 w-40 rounded-full" />
        </span>
      </span>
    </span>
    <span className="flex flex-col">
      <Skeleton variant="text" className="mb-3 w-48 text-title-md lg:text-title-lg" />
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className="flex gap-3 py-3">
          <Skeleton variant="cover" className="w-16 shrink-0" />
          <span className="flex flex-1 flex-col gap-1">
            <Skeleton variant="text" className="w-1/2 text-title-sm" />
            <Skeleton variant="text" className="w-1/3 text-body-sm" />
            <Skeleton className="mt-2 h-0.75 w-full rounded-full" />
            <Skeleton variant="text" className="w-2/3 text-body-sm" />
          </span>
        </span>
      ))}
    </span>
  </SkeletonRegion>
);

/**
 * The member's library (docs/design/page-inventory.md Phase 3A): the h1 «مكتبتي», «أكمل القراءة» (the novel she read
 * last), then every novel she is reading with her progress, newest first, 20 a page with «عرض المزيد» (the same
 * requests as before: GET /api/library/reading-progress). Each novel's «⋮» continues, opens the novel, adds it to a
 * reading list (the add-to-list sheet, which also makes a new list), turns its new-chapter notifications off or on
 * (PATCH /api/library/novel/{id}) or removes it from the library (confirmed; DELETE /api/library/novel/{id}). A skeleton while it loads, the error with a retry (never an empty library for a failure),
 * and an empty state with a way to discover novels.
 */
const Library = () => {
  const { t } = useTranslation();
  const query = useGetReadingHistoryPages(PAGE_SIZE);
  const removeFromLibrary = useRemoveFromLibrary();
  const setNotifications = useSetNewChapterNotifications();
  // The novel a sheet is about stays set while the sheet closes, so it closes with its animation and its words.
  const [adding, setAdding] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const askToAdd = (item) => {
    setAdding(item);
    setAddOpen(true);
  };
  const askToRemove = (item) => {
    setRemoving(item);
    setRemoveOpen(true);
  };
  const listHeadingId = useId();
  const listHeading = useRef(null);
  const emptyState = useRef(null);
  // After a removal its row (and the «⋮» that had focus) is gone: focus goes to the list's heading, or to the empty
  // state's heading when that was the last novel, not to the page's top. An effect, so it runs once the confirm (a
  // child, whose effect runs first) has closed and the page is no longer inert.
  const focusHeading = useRef(false);
  useEffect(() => {
    if (removeOpen || !focusHeading.current) return;
    focusHeading.current = false;
    // After the dialog's close event, which puts focus back on the trigger when it is still there.
    const timer = setTimeout(() => {
      const heading = listHeading.current?.isConnected ? listHeading.current : emptyState.current?.querySelector("h2");
      if (!heading) return;
      if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
      heading.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [removeOpen]);

  // Her new-chapter notifications for one novel, as the app's switch: it flips at once, and back with the reason if the
  // server refuses (useSetNewChapterNotifications). Each flip says how it went once the server has answered; a second
  // flip of the same novel before then is sent after the first, and only the last one speaks.
  const flips = useRef(new Map());
  const applyNotifications = (item, notify) => {
    const turn = (flips.current.get(item.novelId) ?? 0) + 1;
    flips.current.set(item.novelId, turn);
    setNotifications.mutate({
      novelId: item.novelId,
      notify,
      previous: !notify,
      report: (error) => {
        if (flips.current.get(item.novelId) !== turn) return;
        if (!error) {
          toast.success(t(notify ? "library.unmutedToast" : "library.mutedToast", { title: item.title }));
          return;
        }
        const message = errorMessage(error) ?? t(notify ? "library.unmuteFailed" : "library.muteFailed");
        // Not in her library any more: nothing to retry (the library loads again without it).
        toast.error(
          message,
          error.code === "NotInLibrary"
            ? undefined
            : { action: { label: t("ui.retry"), onClick: () => applyNotifications(item, notify) } }
        );
      },
    });
  };
  const toggleNotifications = (item) => applyNotifications(item, item.notifyNewChapters === false);

  const items = useMemo(() => uniqueEntries(query.data?.pages), [query.data]);
  const first = continueFirst(items);
  const total = Number(query.data?.pages?.[0]?.totalItemsCount) || items.length;

  const confirmRemove = () => {
    const item = removing;
    if (!item) return;
    removeFromLibrary.mutate(
      { novelId: item.novelId },
      {
        onSuccess: () => {
          setRemoveOpen(false);
          toast.success(t("library.removed", { title: item.title }));
          focusHeading.current = true;
        },
        onError: (error) => toast.error(errorMessage(error) ?? t("ui.loadFailed")),
      }
    );
  };

  let body;
  if (query.isPending) body = <LibrarySkeleton />;
  else if (query.isError && items.length === 0) {
    body = (
      <ErrorState
        error={query.error}
        message={t("library.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (items.length === 0) {
    body = (
      <div ref={emptyState}>
        <EmptyState
          icon={BookOpen}
          titleAs="h2"
          title={t("library.empty")}
          description={t("library.emptyHint")}
          action={
            <Button href="/search" size="compact" icon={Compass}>
              {t("library.discover")}
            </Button>
          }
        />
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-7 lg:gap-10">
        {first && <ContinueCard item={first} onAddToList={askToAdd} onToggleNotifications={toggleNotifications} onRemove={askToRemove} />}
        <section aria-labelledby={listHeadingId}>
          <div className="mb-1 flex flex-wrap items-baseline gap-x-3">
            <h2
              ref={listHeading}
              id={listHeadingId}
              tabIndex={-1}
              className="text-title-md text-on-surface outline-hidden lg:text-title-lg"
            >
              {t("library.allTitle")}
            </h2>
            <span className="text-body-sm text-on-surface-variant">{t("readingLists.novels", { count: total })}</span>
          </div>
          <ul aria-label={t("library.list")} className="flex flex-col">
            {items.map((item, index) => (
              <li key={item.novelId}>
                {index > 0 && <span aria-hidden="true" className="ms-19 block h-px bg-outline-variant" />}
                <LibraryRow item={item} onAddToList={askToAdd} onToggleNotifications={toggleNotifications} onRemove={askToRemove} />
              </li>
            ))}
          </ul>
          <LoadMore
            className="mt-4"
            hasMore={Boolean(query.hasNextPage)}
            loading={query.isFetchingNextPage}
            error={query.isFetchNextPageError ? query.error : null}
            onLoadMore={() => query.fetchNextPage()}
            pagesLoaded={query.data?.pages.length ?? 1}
            loadedCount={items.length}
          />
        </section>
      </div>
    );
  }

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <PageHeader title={t("library.title")} description={t("library.description")} />
      {body}
      {adding && (
        <Suspense fallback={null}>
          <AddNovelToReadingListModal
            isOpen={addOpen}
            onClose={() => setAddOpen(false)}
            novelId={adding.novelId}
            novelTitle={adding.title}
          />
        </Suspense>
      )}
      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={confirmRemove}
        destructive
        loading={removeFromLibrary.isPending}
        title={t("library.removeTitle")}
        message={removing ? t("library.removeMessage", { title: removing.title }) : null}
        confirmLabel={t("library.removeConfirm")}
      />
    </Container>
  );
};

// A guest sees why to sign in (the shell's sign-in state, as the notifications and the settings), and nothing is
// requested. Not a search result: public/_headers sends noindex, and the page says the same.
const LibraryPage = () => {
  const { t } = useTranslation();
  const token = Cookies.get(TOKEN_KEY);
  const me = useGetLoggedInUser();
  const signedIn = Boolean(token) && (me.isLoading || Boolean(me.data?.userName));
  return (
    <>
      <PageMeta title="مكتبتي | سرد" robots="noindex" />
      {signedIn ? (
        <Library />
      ) : (
        <GuestEmptyState
          path="/library"
          icon={LibraryBig}
          title={t("ui.shell.nav.library")}
          message={t("ui.shell.guest.library.message")}
          description={t("ui.shell.guest.library.description")}
        />
      )}
    </>
  );
};

export default LibraryPage;
