import "../../locale/studio";
import { useState } from "react";
import { FileX2, Lock, NotebookPen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import ProtectedRoute from "../../components/auth/protected-route";
import PageMeta from "../../components/common/PageMeta";
import { useGetChapterById } from "../../hooks/work/useGetChapterById";
import { useGetWorkById } from "../../hooks/work/useGetWorkById";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { errorMessage } from "../../ui/error-message";
import { STUDIO_PATH } from "../../ui/layout/nav";
import ChapterEditor from "./chapter-editor/ChapterEditor";
import { nextSession } from "./chapter-editor/chapter-draft";

/** The editor's shape while the novel and the chapter load: the trail and the state line, the toolbar, the title, lines. */
const EditorSkeleton = () => {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className="sr-only">{t("studio.editor.heading")}</h1>
      <SkeletonRegion label={t("studio.editor.loading")} className="flex flex-col">
        <Container width="content" className="flex flex-col gap-4 pt-6 pb-6 lg:pt-8">
          <Skeleton variant="text" className="w-56 text-body-sm" />
          <span className="flex items-center gap-3">
            <Skeleton className="h-6 w-16 rounded-badge" />
            <Skeleton variant="text" className="w-28 text-body-sm" />
          </span>
        </Container>
        <span aria-hidden="true" className="block h-12 border-b border-outline-variant bg-surface-container-low" />
        <span className="mx-auto flex w-full max-w-reader flex-col gap-6 px-5 pt-8">
          <Skeleton variant="text" className="w-3/5 text-headline-sm" />
          <Skeleton variant="text" lines={6} className="font-reading text-title-lg" />
        </span>
      </SkeletonRegion>
    </div>
  );
};

/** A page that can't open: the novel or the chapter isn't there, or the novel isn't hers. A retry can't help. */
const Missing = ({ icon, title, description, href, action }) => (
  <Container width="content" className="pt-6 lg:pt-8">
    <EmptyState
      icon={icon}
      titleAs="h1"
      title={title}
      description={description}
      action={
        <Button href={href} variant="tonal" size="compact">
          {action}
        </Button>
      }
    />
  </Container>
);

/**
 * Loads what the editor needs (the novel; the chapter unless it is new) and opens it once both are here; until then its
 * skeleton, and the states where it can't open (docs/design/page-inventory.md §1.4: `useGetWorkById`,
 * `useGetChapterById`). Once open, the editor stays: later reads of the chapter are its own business (ChapterEditor).
 */
const EditorLoader = ({ workId, chapterId, onCreated }) => {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  const workQuery = useGetWorkById(workId);
  // Once the editor is open, it reads the chapter itself (and stops reading it while deleting it).
  const chapterQuery = useGetChapterById(workId, chapterId, { enabled: Boolean(chapterId) && !opened });
  const work = workQuery.data;
  const chapter = chapterId ? chapterQuery.data : null;
  const ready = Boolean(work?.id) && (!chapterId || Boolean(chapter?.id));
  if (ready && !opened) setOpened(true);

  if (opened || ready) return <ChapterEditor work={work} initial={chapter} onCreated={onCreated} />;

  // Failed for good (TanStack has given up retrying): the novel's failure first.
  const workError = !work?.id ? workQuery.error : null;
  const chapterError = chapterId && !chapter?.id ? chapterQuery.error : null;
  const error = workError ?? chapterError;
  if (!error) return <EditorSkeleton />;
  const workHref = `/dashboard/works/${workId}/edit`;
  const status = error.status;
  if (workError && (status === 404 || status === 400)) {
    return (
      <Missing
        icon={NotebookPen}
        title={t("workPage.edit.error.title")}
        description={t("workPage.edit.error.subtitle")}
        href={STUDIO_PATH}
        action={t("workPage.edit.error.backButton")}
      />
    );
  }
  if (status === 403) {
    return (
      <Missing
        icon={Lock}
        title={t("studio.edit.notYoursTitle")}
        description={errorMessage(error) ?? t("studio.edit.notYoursMessage")}
        href={STUDIO_PATH}
        action={t("workPage.edit.error.backButton")}
      />
    );
  }
  if (!workError && (status === 404 || status === 400)) {
    return (
      <Missing
        icon={FileX2}
        title={t("studio.editor.goneTitle")}
        description={t("studio.editor.goneMessage")}
        href={workHref}
        action={t("studio.editor.backToWork")}
      />
    );
  }
  const failing = workError ? workQuery : chapterQuery;
  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <h1 className="sr-only">{t("studio.editor.heading")}</h1>
      <ErrorState
        error={error}
        message={workError ? t("studio.edit.loadFailed") : t("studio.editor.loadFailed")}
        onRetry={() => failing.refetch()}
        retrying={failing.isFetching}
      />
    </Container>
  );
};

/**
 * The chapter editor's route: `/dashboard/works/:workId/chapters/new` and `…/chapters/:chapterId/edit` (studio layout;
 * the page title and noindex of decision D10). A new chapter, once saved, moves to its own address without the editor
 * starting again: the address it created is the same session (`created`); any other chapter, or «فصل جديد» again,
 * opens a fresh editor.
 */
const ChapterEditorPage = () => {
  const { t } = useTranslation();
  const { workId, chapterId: param } = useParams();
  const chapterId = param && param !== "new" ? param : null;
  const [session, setSession] = useState({ chapterId, created: null, n: 0 });
  const next = nextSession(session, chapterId);
  if (next !== session) setSession(next);

  return (
    <>
      <PageMeta title={t("studio.editor.metaTitleLoading")} robots="noindex" />
      <ProtectedRoute>
        <EditorLoader
          key={`${workId}:${session.n}`}
          workId={workId}
          chapterId={chapterId}
          onCreated={(id) => setSession((current) => ({ ...current, created: id }))}
        />
      </ProtectedRoute>
    </>
  );
};

export default ChapterEditorPage;
