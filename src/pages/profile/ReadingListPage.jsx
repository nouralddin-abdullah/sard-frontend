import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookMarked, Compass } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AuthRequiredModal from "../../components/common/AuthRequiredModal";
import PageMeta from "../../components/common/PageMeta";
import UpdateReadingListModal from "../../components/profile/UpdateReadingListModal";
import { useDeleteReadingList } from "../../hooks/reading-list/useDeleteReadingList";
import { useFollowReadingList } from "../../hooks/reading-list/useFollowReadingList";
import { useGetReadingListById } from "../../hooks/reading-list/useGetReadingListById";
import { useRemoveNovelFromReadingList } from "../../hooks/reading-list/useRemoveNovelFromReadingList";
import { useUnfollowReadingList } from "../../hooks/reading-list/useUnfollowReadingList";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { errorMessage } from "../../ui/error-message";
import { clip } from "../../utils/seo";
import ListHeader from "./reading-list/ListHeader";
import ListNovelRow from "./reading-list/ListNovelRow";

// The add-to-list sheet loads when she first opens it.
const AddNovelToReadingListModal = lazy(() => import("../../components/novel/AddNovelToReadingListModal"));

// public/_headers sends this for /reading-list/* and /profile/:username/list/*; the page says the same in every state.
const ROBOTS = "noindex, follow";

/** The page's shape while the list loads: the picture, the name and its facts, then rows. */
const ListSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-8">
    <span className="flex flex-col gap-5 md:flex-row md:gap-8">
      <Skeleton className="aspect-square w-36 shrink-0 md:w-44 lg:w-52" />
      <span className="flex flex-1 flex-col gap-3">
        <Skeleton variant="text" className="w-1/2 text-headline-sm lg:text-headline-md" />
        <Skeleton variant="text" className="w-1/3 text-label-md" />
        <Skeleton variant="text" lines={2} className="max-w-text text-body-lg" />
        <Skeleton className="mt-2 h-12 w-44 rounded-full" />
      </span>
    </span>
    <span className="flex flex-col">
      {Array.from({ length: 3 }, (_, index) => (
        <span key={index} className="flex gap-3 py-3">
          <Skeleton variant="cover" className="w-16 shrink-0" />
          <span className="flex flex-1 flex-col gap-1">
            <Skeleton variant="text" className="w-1/2 text-title-sm" />
            <Skeleton variant="text" className="w-1/4 text-body-sm" />
            <Skeleton variant="text" lines={2} className="text-body-md" />
          </span>
        </span>
      ))}
    </span>
  </SkeletonRegion>
);

/**
 * One reading list, at /reading-list/:listId and /profile/:username/list/:listId (docs/design/page-inventory.md Phase
 * 3A): the list's header (ListHeader: picture, name, privacy, counts, description, owner; edit and delete for the
 * owner, follow or unfollow for anyone else), then its novels as rows (ListNovelRow), each with «أضف إلى قائمة» and,
 * for the owner, «إزالة من القائمة». Edit is UpdateReadingListModal (a sheet); delete and remove are confirmed. A guest
 * who follows or adds is asked to sign in. Opened from a profile, «العودة إلى الملف الشخصي» leads back, as before.
 *
 * The same requests as before (GET, POST follow, DELETE unfollow, DELETE the list, DELETE a novel from it). A 404 (no
 * such list, or its owner blocked the viewer) is «القائمة غير موجودة»; another failure is an error with a retry.
 */
const ReadingListPage = () => {
  const { t } = useTranslation();
  const { username, listId } = useParams();
  const navigate = useNavigate();
  const novelsHeadingId = useId();
  const novelsHeading = useRef(null);
  const { data: list, isLoading, error, refetch, isFetching, dataUpdatedAt } = useGetReadingListById(listId);
  const { data: me } = useGetLoggedInUser();
  const signedIn = Boolean(me?.userName);

  const followList = useFollowReadingList();
  const unfollowList = useUnfollowReadingList();
  const removeNovel = useRemoveNovelFromReadingList();
  const deleteList = useDeleteReadingList();

  // Each sheet keeps what it is about while it closes, so it closes with its animation and its words.
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  // After a removal its row (and the «⋮» that had focus) is gone: focus goes to the list's heading, not to the page's
  // top. An effect, so it runs once the confirm (a child, whose effect runs first) has closed and the page is no longer
  // inert.
  const focusHeading = useRef(false);
  useEffect(() => {
    if (removeOpen || !focusHeading.current) return;
    focusHeading.current = false;
    // After the dialog's close event, which puts focus back on the trigger when it is still there.
    const timer = setTimeout(() => novelsHeading.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [removeOpen]);
  const [adding, setAdding] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [authAction, setAuthAction] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);

  // The API may keep the picture's file name when it is replaced: the time of the last fetch makes the URL new.
  const coverUrl = useMemo(() => {
    const url = list?.coverImageUrl;
    if (!url) return null;
    return `${url}${url.includes("?") ? "&" : "?"}t=${dataUpdatedAt}`;
  }, [list?.coverImageUrl, dataUpdatedAt]);

  const askToSignIn = (action) => {
    setAuthAction(action);
    setAuthOpen(true);
  };

  const toggleFollow = () => {
    if (!list) return;
    if (!signedIn) return askToSignIn(t("readingLists.followAuth"));
    const mutation = list.isFollowing ? unfollowList : followList;
    const failed = list.isFollowing ? t("readingLists.unfollowFailed") : t("readingLists.followFailed");
    mutation.mutate(listId, { onError: (failure) => toast.error(errorMessage(failure) ?? failed) });
  };

  const askToAdd = (novel) => {
    if (!signedIn) return askToSignIn(t("readingLists.addAuth"));
    setAdding(novel);
    setAddOpen(true);
  };

  const askToRemove = (novel) => {
    setRemoving(novel);
    setRemoveOpen(true);
  };

  const confirmRemove = () => {
    if (!list || !removing) return;
    removeNovel.mutate(
      { readingListId: list.id, novelId: removing.novelId },
      {
        onSuccess: () => {
          setRemoveOpen(false);
          toast.success(t("readingLists.removed"));
          focusHeading.current = true;
        },
        onError: (failure) => toast.error(errorMessage(failure) ?? t("readingLists.removeFailed")),
      }
    );
  };

  // The hook says how it went (a toast); once it is gone, back to her profile, as before.
  const confirmDelete = () => {
    if (!list) return;
    deleteList.mutate(list.id, {
      onSuccess: () => {
        setDeleteOpen(false);
        navigate(`/profile/${me?.userName || username}`);
      },
    });
  };

  const back = username && (
    <div>
      <Button href={`/profile/${username}`} variant="text" size="compact" icon={ArrowLeft} mirror className="-ms-3">
        {t("readingLists.backToProfile")}
      </Button>
    </div>
  );

  let content;
  if (isLoading) {
    content = <ListSkeleton />;
  } else if (error && error.response?.status !== 404) {
    content = (
      <>
        <PageHeader title={t("readingLists.pageTitle")} />
        <ErrorState error={error} message={t("readingLists.loadFailed")} onRetry={() => refetch()} retrying={isFetching} />
      </>
    );
  } else if (!list) {
    content = (
      <>
        <PageHeader title={t("readingLists.notFound")} />
        <EmptyState
          icon={BookMarked}
          title={t("readingLists.notFoundHint")}
          action={
            <Button href="/search" size="compact" icon={Compass}>
              {t("readingLists.discover")}
            </Button>
          }
        />
      </>
    );
  } else {
    const novels = list.novels ?? [];
    content = (
      <>
        <ListHeader
          list={list}
          coverUrl={coverUrl}
          following={Boolean(list.isFollowing)}
          followBusy={followList.isPending || unfollowList.isPending}
          onFollow={toggleFollow}
          onEdit={() => setEditOpen(true)}
          onDelete={() => setDeleteOpen(true)}
        />
        <section aria-labelledby={novelsHeadingId}>
          <div className="mb-1 flex flex-wrap items-baseline gap-x-3">
            <h2
              ref={novelsHeading}
              id={novelsHeadingId}
              tabIndex={-1}
              className="text-title-md text-on-surface outline-hidden lg:text-title-lg"
            >
              {t("readingLists.novelsHeading")}
            </h2>
            {novels.length > 0 && (
              <span className="text-body-sm text-on-surface-variant">{t("readingLists.novels", { count: novels.length })}</span>
            )}
          </div>
          {novels.length > 0 ? (
            <ul aria-label={t("readingLists.novelsList", { name: list.name })} className="flex flex-col">
              {novels.map((novel, index) => (
                <li key={novel.novelId}>
                  {index > 0 && <span aria-hidden="true" className="ms-19 block h-px bg-outline-variant" />}
                  <ListNovelRow novel={novel} isOwner={Boolean(list.isOwner)} onAddToList={askToAdd} onRemove={askToRemove} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={BookMarked}
              title={t("readingLists.emptyList")}
              description={list.isOwner ? t("readingLists.emptyListOwner") : t("readingLists.emptyListOther")}
              action={
                <Button href="/search" size="compact" icon={Compass}>
                  {t("readingLists.discover")}
                </Button>
              }
            />
          )}
        </section>
      </>
    );
  }

  // One PageMeta for every state (the tags change in place as the list loads); noindex, follow in each.
  const found = !isLoading && !error && list;
  const missing = !isLoading && !list && (!error || error.response?.status === 404);
  const meta = found
    ? {
        title: `${list.name} - قائمة قراءة | سرد`,
        description: clip(list.description) || `قائمة قراءة «${list.name}» على سرد.`,
        path: `/reading-list/${listId}`,
      }
    : { title: missing ? "القائمة غير موجودة | سرد" : "قائمة القراءة | سرد" };

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <PageMeta {...meta} robots={ROBOTS} />
      {back}
      {content}

      {list?.isOwner && (
        <UpdateReadingListModal isOpen={editOpen} onClose={() => setEditOpen(false)} readingList={list} coverUrl={coverUrl} />
      )}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
        destructive
        loading={deleteList.isPending}
        title={t("readingLists.deleteTitle")}
        message={list ? t("readingLists.deleteMessage", { name: list.name }) : null}
        confirmLabel={t("readingLists.deleteConfirm")}
      />
      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={confirmRemove}
        destructive
        loading={removeNovel.isPending}
        title={t("readingLists.removeTitle")}
        message={removing ? t("readingLists.removeMessage", { title: removing.title }) : null}
        confirmLabel={t("readingLists.removeConfirm")}
      />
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
      <AuthRequiredModal isOpen={authOpen} onClose={() => setAuthOpen(false)} action={authAction} />
    </Container>
  );
};

export default ReadingListPage;
