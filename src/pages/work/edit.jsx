import "../../locale/studio";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Lock, NotebookPen, Save, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useParams } from "react-router-dom";
import { toast } from "sonner";
import ProtectedRoute from "../../components/auth/protected-route";
import PageMeta from "../../components/common/PageMeta";
import PrivilegeSystemSetup from "../../components/work/PrivilegeSystemSetup";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import { useGetNovelPrivilege } from "../../hooks/novel/useGetNovelPrivilege";
import { useDeleteChapter } from "../../hooks/work/useDeleteChapter";
import { forgetWork } from "../../hooks/work/useDeleteWork";
import { useGetWorkById } from "../../hooks/work/useGetWorkById";
import { useGetWorkChapters } from "../../hooks/work/useGetWorkChapters";
import { useReorderWorkChapters } from "../../hooks/work/useReorderWorkChapters";
import { useUpdateWork } from "../../hooks/work/useUpdateWork";
import { useUpdateWorkCover } from "../../hooks/work/useUpdateWorkCover";
import Button from "../../ui/Button";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import Tabs from "../../ui/Tabs";
import { errorMessage } from "../../ui/error-message";
import { formatDayTime, formatNumber } from "../../ui/format";
import { STUDIO_PATH } from "../../ui/layout/nav";
import { coverErrorKey } from "../../utils/cover-image";
import ChaptersPanel from "./edit/ChaptersPanel";
import WorkHeader from "./edit/WorkHeader";
import useWorkActions from "./edit/useWorkActions";
import NovelForm from "./studio/NovelForm";
import { DEFAULT_VIEW, mergeOrder, normalizeChapters, orderedBy, sameOrder } from "./studio/chapter-list.js";
import { EMPTY_DRAFT, draftView, publishedSequence, settingsOf } from "./studio/early-access.js";
import { changedDetails, fieldIds, rebaseDetails, serverFieldErrors, valuesOf } from "./studio/novel-form.js";
import { publishedChapters } from "./studio/work-actions.js";
import useCoverState from "./studio/useCoverState";
import useLeaveGuard from "./studio/useLeaveGuard";
import useNovelForm from "./studio/useNovelForm";
import useSingleFlight from "./studio/useSingleFlight";

const IDS = fieldIds("work");
const TABS = ["details", "chapters", "early-access"];
// The tabs' names before Phase 5A, still sent by the chapter editor (focusTab) and kept in this tab's storage.
const OLD_TABS = { story: "details", privilege: "early-access" };
const TAB_KEY = "work-editor-active-tab";

const tabFrom = (value) => {
  const tab = OLD_TABS[value] ?? value;
  return TABS.includes(tab) ? tab : null;
};

/** The tab to open: the one the chapter editor asks for, else the one she was on in this browser tab, else chapters. */
const initialTab = (state) => {
  const asked = tabFrom(state?.focusTab);
  if (asked) return asked;
  try {
    return tabFrom(sessionStorage.getItem(TAB_KEY)) ?? "chapters";
  } catch {
    return "chapters";
  }
};

/** The page's shape while the novel loads: the trail, the cover and title, the tabs and some rows. */
const EditSkeleton = () => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:pt-8">
      <h1 className="sr-only">{t("studio.edit.loadingTitle")}</h1>
      <SkeletonRegion className="flex flex-col gap-6">
        <Skeleton variant="text" className="w-48 text-body-sm" />
        <span className="flex items-start gap-4">
          <Skeleton variant="cover" className="w-18 shrink-0 lg:w-24" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton variant="text" className="w-3/5 text-headline-sm lg:text-headline-md" />
            <Skeleton className="h-6 w-20 rounded-badge" />
            <Skeleton variant="text" className="w-2/5 text-label-md" />
          </span>
        </span>
        <Skeleton className="h-12 rounded-none" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} variant="text" lines={2} className="text-title-sm" />
        ))}
      </SkeletonRegion>
    </Container>
  );
};

/**
 * The work page with the novel loaded (docs/design/page-inventory.md Phase 5A; the app's workspace, its details form
 * and its early-access screen as tabs): the header, then «التفاصيل» (the novel form: cover, title, summary, genres and
 * status, saved together; the cover upload after the details), «الفصول» (ChaptersPanel: reorder, delete, the editor),
 * and «الوصول المبكر» (PrivilegeSystemSetup). Every form's state lives here, so switching tabs loses nothing, and leaving
 * with anything unsaved asks first (useLeaveGuard). Every write is one request per press (useSingleFlight). The
 * header's «⋮» publishes, hides or deletes the novel (useWorkActions); deleted, the page gives way to her studio
 * without asking about unsaved edits (they belonged to the novel), and Back doesn't come back to it.
 */
const WorkEditor = ({ work, workQuery, onDeleted }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const queryClient = useQueryClient();
  const workId = work.id;
  const title = work.title?.trim() || t("workPage.edit.header.untitled");
  const formRef = useRef(null);

  const chaptersQuery = useGetWorkChapters(workId);
  const privilegeQuery = useGetNovelPrivilege(workId, true, { staleTime: 0 });
  const { data: genres = [] } = useGetGenresList();
  const updateWork = useUpdateWork();
  const updateCover = useUpdateWorkCover();
  const reorder = useReorderWorkChapters();
  const deleteChapter = useDeleteChapter();
  const [saveDetails, savingDetails] = useSingleFlight();
  const [saveOrder, savingOrder] = useSingleFlight();
  const [removeChapter, removing] = useSingleFlight();

  // ----- tabs
  const [tab, setTab] = useState(() => initialTab(location.state));
  const [askedTab, setAskedTab] = useState(location.state?.focusTab);
  if (location.state?.focusTab !== askedTab) {
    // The chapter editor sent her back here again: its tab opens.
    setAskedTab(location.state?.focusTab);
    const asked = tabFrom(location.state?.focusTab);
    if (asked) setTab(asked);
  }
  const chooseTab = (next) => {
    setTab(next);
    try {
      sessionStorage.setItem(TAB_KEY, next);
    } catch {
      // Storage off: the page opens on its chapters next time.
    }
  };

  // ----- details
  // `baseline` is the novel as saved, the copy her changes are measured against: a save sends only what differs from
  // it (changedDetails), and only those fields are checked (an old summary over 2000 characters doesn't stop a status).
  const [baseline, setBaseline] = useState(() => valuesOf(work));
  const form = useNovelForm(valuesOf(work), { ids: IDS, baseline });
  const [cover, setCover, currentCover] = useCoverState();
  const [detailsAlert, setDetailsAlert] = useState(null);
  const changes = changedDetails(form.values, baseline);
  const detailsDirty = Object.keys(changes).length > 0;
  const [seenWork, setSeenWork] = useState(workQuery.dataUpdatedAt);
  if (seenWork !== workQuery.dataUpdatedAt) {
    // The novel was read again (saved here, or changed in the app): the fields she hasn't touched follow it, hers stay.
    setSeenWork(workQuery.dataUpdatedAt);
    const server = valuesOf(work);
    form.rebase(rebaseDetails(form.values, baseline, server));
    setBaseline(server);
  }

  const onSaveDetails = (event) => {
    event.preventDefault();
    setDetailsAlert(null);
    if (!detailsDirty && !cover) {
      toast.info(t("studio.edit.nothingChanged"));
      return;
    }
    if (!form.check()) return;
    saveDetails(async () => {
      // What this save sends, as it is now: anything she types while it is on its way stays unsaved, and is kept.
      const sent = changes;
      const coverSent = cover;
      let detailsSaved = false;
      if (Object.keys(sent).length > 0) {
        try {
          await updateWork.mutateAsync({ workId, payload: sent });
          detailsSaved = true;
          setBaseline((current) => ({ ...current, ...sent }));
        } catch (error) {
          const fields = serverFieldErrors(error?.details?.validationErrors);
          if (error?.code === "InvalidGenres" && errorMessage(error)) fields.genres = errorMessage(error);
          if (!form.showServerErrors(fields)) setDetailsAlert(errorMessage(error) ?? t("studio.edit.saveFailed"));
          return;
        }
      }
      if (coverSent) {
        try {
          await updateCover.mutateAsync({ workId, coverFile: coverSent.file });
          // Another cover picked meanwhile waits for the next save.
          if (currentCover() === coverSent) setCover(null);
        } catch (error) {
          const key = coverErrorKey(error?.code);
          form.showServerErrors({ cover: key ? t(key) : (errorMessage(error) ?? t("cover.errors.generic")) });
          if (detailsSaved) setDetailsAlert(t("studio.edit.coverFailedDetailsSaved"));
          return;
        }
      }
      toast.success(t("studio.edit.saved"));
    });
  };

  const discardDetails = () => {
    form.reset(baseline);
    setCover(null);
    setDetailsAlert(null);
  };

  // ----- chapters
  const chapters = useMemo(() => normalizeChapters(chaptersQuery.data), [chaptersQuery.data]);
  const serverOrder = useMemo(() => chapters.map((chapter) => chapter.id), [chapters]);
  const [localOrder, setLocalOrder] = useState(null);
  const order = mergeOrder(localOrder, serverOrder);
  const orderDirty = localOrder !== null && !sameOrder(order, serverOrder);
  const [view, setView] = useState(DEFAULT_VIEW);
  const [pendingDelete, setPendingDelete] = useState(null);
  // One clock for the list's dates: a schedule that has come due says so.
  const [now] = useState(() => Date.now());
  const chaptersKey = ["my-works", workId, "chapters"];

  const onSaveOrder = () =>
    saveOrder(async () => {
      try {
        await reorder.mutateAsync({ workId, orderedChapterIds: order });
        queryClient.setQueryData(chaptersKey, orderedBy(chapters, order));
        setLocalOrder(null);
        toast.success(t("studio.chapters.orderSaved"));
      } catch (error) {
        if (error?.code === "InvalidChapterOrder") {
          // Her chapters changed elsewhere (one added or deleted in the app): read them again. Her order stays for the
          // chapters still there, new ones join at the end, and she looks again before saving (the app's way).
          await chaptersQuery.refetch();
          toast.info(t("studio.chapters.orderStale"));
          return;
        }
        toast.error(errorMessage(error) ?? t("studio.chapters.orderFailed"));
      }
    });

  const confirmDelete = () =>
    removeChapter(async () => {
      const chapter = pendingDelete;
      if (!chapter) return;
      const gone = () => {
        queryClient.setQueryData(chaptersKey, (list) =>
          Array.isArray(list) ? list.filter((item) => item.id !== chapter.id) : list
        );
        setLocalOrder((current) => (current ? current.filter((id) => id !== chapter.id) : current));
        setPendingDelete(null);
      };
      try {
        await deleteChapter.mutateAsync({ workId, chapterId: chapter.id });
        gone();
        toast.success(t("studio.chapters.deleted"));
      } catch (error) {
        // Already gone (deleted elsewhere): it leaves the list, as a delete would.
        if (error?.status === 404) {
          gone();
          toast.info(t("studio.chapters.alreadyDeleted"));
          return;
        }
        toast.error(errorMessage(error) ?? t("studio.chapters.deleteFailed"));
      }
    });

  // ----- early access
  const settings = settingsOf(privilegeQuery.data);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const earlyAccessDirty =
    privilegeQuery.isSuccess && chaptersQuery.isSuccess && draftView(settings, publishedSequence(chapters), draft).dirty;

  // The words a locked chapter's row says (#94): when it opens to everyone, for subscribers only, or just locked.
  const lockOf = (chapter) => {
    if (String(chapter.status).toLowerCase() !== "published" || chapter.isLocked !== true) return null;
    if (chapter.unlocksAt) return t("studio.chapters.opensOn", { when: formatDayTime(chapter.unlocksAt, now) });
    if (settings.subscribersOnly) return t("studio.chapters.forSubscribers");
    return t("studio.chapters.earlyAccess");
  };

  const leave = useLeaveGuard(detailsDirty || Boolean(cover) || orderDirty || earlyAccessDirty);

  const actions = useWorkActions({
    work,
    title,
    publishedCount: publishedChapters(work, chaptersQuery.isSuccess ? chapters : undefined),
    onDeleted: () => {
      onDeleted();
      leave.replaceWith(STUDIO_PATH);
    },
  });

  const details = (
    <div className="pt-6">
      <NovelForm
        idPrefix="work"
        formRef={formRef}
        values={form.values}
        onChange={form.change}
        errors={form.errors}
        cover={cover}
        onCover={(next) => {
          setCover(next);
          form.clearError("cover");
        }}
        currentCoverUrl={work.coverImageUrl || null}
        genres={genres}
        genresFull={form.genresFull}
        showStatus
        alert={detailsAlert}
        note={detailsDirty || cover ? t("studio.edit.unsaved") : null}
        onSubmit={onSaveDetails}
        actions={
          <>
            <Button type="submit" icon={Save} loading={savingDetails} className="w-full sm:w-auto">
              {t("studio.edit.save")}
            </Button>
            {(detailsDirty || cover) && (
              <Button variant="text" icon={Undo2} mirror onClick={discardDetails} disabled={savingDetails} className="w-full sm:w-auto">
                {t("studio.edit.discard")}
              </Button>
            )}
          </>
        }
      />
    </div>
  );

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 pb-16 lg:gap-8 lg:pt-8">
      <PageMeta title={t("studio.edit.metaTitle", { title })} robots="noindex" />
      <WorkHeader work={work} title={title} actions={actions} />
      <Tabs
        label={t("studio.edit.sections")}
        value={tab}
        onChange={chooseTab}
        items={[
          { value: "details", label: t("studio.edit.tabs.details") },
          { value: "chapters", label: t("studio.edit.tabs.chapters"), count: chaptersQuery.isSuccess ? chapters.length : undefined },
          { value: "early-access", label: t("studio.edit.tabs.earlyAccess") },
        ]}
      >
        {(value) =>
          value === "details" ? (
            details
          ) : value === "chapters" ? (
            <ChaptersPanel
              workId={workId}
              query={chaptersQuery}
              chapters={chapters}
              order={order}
              onOrderChange={setLocalOrder}
              orderDirty={orderDirty}
              onSaveOrder={onSaveOrder}
              savingOrder={savingOrder}
              onUndoOrder={() => setLocalOrder(null)}
              view={view}
              onViewChange={setView}
              lockOf={lockOf}
              onDelete={setPendingDelete}
              now={now}
            />
          ) : (
            <PrivilegeSystemSetup
              workId={workId}
              hidden={work.isDraft === true}
              chapters={chapters}
              chaptersQuery={chaptersQuery}
              privilegeQuery={privilegeQuery}
              draft={draft}
              onDraft={setDraft}
            />
          )
        }
      </Tabs>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={removing}
        title={t("studio.chapters.deleteTitle", {
          title: pendingDelete?.title?.trim() || t("studio.chapters.untitled"),
        })}
        message={
          pendingDelete
            ? t("studio.chapters.deleteMessage", {
                count: Number(pendingDelete.totalCommentsCount ?? 0) || 0,
                formatted: formatNumber(Number(pendingDelete.totalCommentsCount ?? 0) || 0),
              })
            : null
        }
        confirmLabel={t("studio.chapters.deleteConfirm")}
      />
      {actions.dialogs}
      {leave.dialog}
    </Container>
  );
};

/** The novel isn't there (deleted, a wrong link) or isn't hers: a retry can't help; her novels can. */
const MissingWork = ({ forbidden, message }) => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <EmptyState
        icon={forbidden ? Lock : NotebookPen}
        titleAs="h1"
        title={forbidden ? t("studio.edit.notYoursTitle") : t("workPage.edit.error.title")}
        description={forbidden ? (message ?? t("studio.edit.notYoursMessage")) : t("workPage.edit.error.subtitle")}
        action={
          <Button href={STUDIO_PATH} variant="tonal" size="compact">
            {t("workPage.edit.error.backButton")}
          </Button>
        }
      />
    </Container>
  );
};

const EditWork = ({ workId }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workQuery = useGetWorkById(workId);
  const work = workQuery.data;
  // Deleted from this page: once it has gone, its queries go too, so opening its address again finds it gone rather
  // than its old copy (read again, a 404 would keep that copy as the data). Left while the delete ran, the page is gone
  // before the answer: the delete drops them itself (useDeleteWork), and this page isn't told.
  const deleted = useRef(false);
  useEffect(
    () => () => {
      if (deleted.current) forgetWork(queryClient, workId);
    },
    [queryClient, workId]
  );

  if (workQuery.isPending) return <EditSkeleton />;
  if (!work?.id) {
    const status = workQuery.error?.status;
    if (status === 404 || status === 400) return <MissingWork />;
    if (status === 403) return <MissingWork forbidden message={errorMessage(workQuery.error)} />;
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <h1 className="sr-only">{t("studio.edit.loadingTitle")}</h1>
        <ErrorState
          error={workQuery.error}
          message={t("studio.edit.loadFailed")}
          onRetry={() => workQuery.refetch()}
          retrying={workQuery.isFetching}
        />
      </Container>
    );
  }
  return (
    <WorkEditor
      key={work.id}
      work={work}
      workQuery={workQuery}
      onDeleted={() => {
        deleted.current = true;
      }}
    />
  );
};

const EditWorkPage = () => {
  const { t } = useTranslation();
  const { workId } = useParams();
  return (
    <>
      <PageMeta title={t("studio.edit.metaTitleLoading")} robots="noindex" />
      <ProtectedRoute>
        <EditWork key={workId} workId={workId} />
      </ProtectedRoute>
    </>
  );
};

export default EditWorkPage;
