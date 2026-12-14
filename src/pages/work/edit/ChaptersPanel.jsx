import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FileText, SearchX, SquarePen, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import ChoiceChips from "../../../ui/ChoiceChips";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import SegmentedControl from "../../../ui/SegmentedControl";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import SaveBar from "../studio/SaveBar";
import { DEFAULT_VIEW, canReorder, chapterCounts, moveItem, orderedBy, visibleChapters } from "../studio/chapter-list.js";
import ChapterItem from "./ChapterItem";
import useDragReorder from "./useDragReorder";

const MOVE_KEYS = { ArrowUp: -1, ArrowDown: 1 };

/** Chapter rows while the list loads: a handle, two lines and the menu, as ChapterItem draws them. */
const ChaptersSkeleton = () => (
  <SkeletonRegion className="flex flex-col divide-y divide-outline-variant">
    {Array.from({ length: 6 }, (_, index) => (
      <span key={index} className="flex items-center gap-3 py-4">
        <Skeleton className="size-6 shrink-0 rounded-full" />
        <span className="flex flex-1 flex-col gap-2">
          <Skeleton variant="text" className="w-3/5 text-title-sm" />
          <Skeleton variant="text" className="w-2/5 text-body-sm" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * «الفصول» of the work page (docs/design/page-inventory.md Phase 5A; the app's workspace and «ترتيب الفصول»): the counts
 * (published, scheduled, drafts), «فصل جديد», the search, filter and sort the list had, then every chapter in her order.
 * In that order (no filter, no search, «التسلسل») a chapter moves by dragging its handle, or by the handle's arrows
 * from the keyboard (each move is announced); the new order waits in a save bar («حفظ الترتيب», «تراجع») and leaving
 * before saving asks. A row opens the chapter editor; its «⋮» edits or deletes it (the page confirms). The list's
 * order and view live in the page, so they survive a switch of tabs.
 */
const ChaptersPanel = ({
  workId,
  query,
  chapters,
  order,
  onOrderChange,
  orderDirty,
  onSaveOrder,
  savingOrder,
  onUndoOrder,
  view,
  onViewChange,
  lockOf,
  onDelete,
  now,
}) => {
  const { t } = useTranslation();
  const headingId = useId();
  const hintId = useId();
  const listRef = useRef(null);
  const handles = useRef(new Map());
  const focusAfterMove = useRef(null);
  const [announcement, setAnnouncement] = useState("");

  const ordered = useMemo(() => orderedBy(chapters, order), [chapters, order]);
  const counts = chapterCounts(ordered);
  const entries = useMemo(() => visibleChapters(ordered, view), [ordered, view]);
  const reorderable = canReorder(view) && ordered.length > 1;
  const filtered = !canReorder(view);
  const titleOf = (chapter) => chapter.title?.trim() || t("studio.chapters.untitled");

  const move = (from, to) => {
    if (to < 0 || to >= order.length || from === to) return;
    const chapter = ordered[from];
    onOrderChange(moveItem(order, from, to));
    focusAfterMove.current = chapter.id;
    setAnnouncement(
      t("studio.chapters.moved", { title: titleOf(chapter), position: formatNumber(to + 1), total: formatNumber(order.length) })
    );
  };

  // The handle keeps the focus as its chapter moves (React re-creates nothing, but the row's place changes).
  useEffect(() => {
    const id = focusAfterMove.current;
    if (!id) return;
    focusAfterMove.current = null;
    const handle = handles.current.get(id);
    handle?.focus({ preventScroll: true });
    handle?.scrollIntoView?.({ block: "nearest" });
  }, [order]);

  const drag = useDragReorder({ listRef, onMove: move });

  const onHandleKeyDown = (event, index) => {
    let to = null;
    if (event.key in MOVE_KEYS) to = index + MOVE_KEYS[event.key];
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = order.length - 1;
    if (to === null) return;
    event.preventDefault();
    move(index, to);
  };

  const facts = [
    t("studio.chapters.published", { count: counts.published, formatted: formatNumber(counts.published) }),
    counts.scheduled > 0 && t("studio.chapters.scheduledCount", { count: counts.scheduled, formatted: formatNumber(counts.scheduled) }),
    counts.drafts > 0 && t("studio.chapters.drafts", { count: counts.drafts, formatted: formatNumber(counts.drafts) }),
  ].filter(Boolean);

  const newChapter = (
    <Button href={`/dashboard/works/${workId}/chapters/new`} icon={SquarePen} data-testid="start-new-chapter" className="w-full sm:w-auto">
      {t("studio.chapters.newChapter")}
    </Button>
  );

  let body;
  if (query.isPending) body = <ChaptersSkeleton />;
  else if (query.isError && chapters.length === 0) {
    body = (
      <ErrorRetryPanel
        error={query.error}
        message={t("studio.chapters.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (chapters.length === 0) {
    body = (
      <EmptyState
        icon={FileText}
        titleAs="h3"
        title={t("studio.chapters.emptyTitle")}
        description={t("studio.chapters.emptyMessage")}
        action={
          <Button href={`/dashboard/works/${workId}/chapters/new`} size="compact" icon={SquarePen}>
            {t("studio.chapters.writeFirst")}
          </Button>
        }
      />
    );
  } else {
    body = (
      <>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <TextField
            type="search"
            label={t("studio.chapters.search")}
            value={view.search}
            onChange={(event) => onViewChange({ ...view, search: event.target.value })}
            enterKeyHint="search"
            autoComplete="off"
            data-testid="chapter-search"
            className="lg:w-72"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:flex-1 lg:pt-3">
            <ChoiceChips
              label={t("studio.chapters.filters")}
              layout="scroll"
              value={view.filter}
              onChange={(filter) => onViewChange({ ...view, filter })}
              options={["all", "published", "draft"].map((value) => ({
                value,
                label: t(`studio.chapters.filter.${value}`),
              }))}
            />
            <SegmentedControl
              label={t("studio.chapters.sortLabel")}
              value={view.sort}
              onChange={(sort) => onViewChange({ ...view, sort })}
              options={["sequence", "recent"].map((value) => ({ value, label: t(`studio.chapters.sort.${value}`) }))}
              className="self-start"
            />
          </div>
        </div>

        {ordered.length > 1 &&
          (reorderable ? (
            <p id={hintId} className="text-body-sm text-on-surface-variant">
              {t("studio.chapters.reorderHint")}
            </p>
          ) : (
            filtered && (
              <p className="flex flex-wrap items-center gap-x-2 text-body-sm text-on-surface-variant">
                <span>{t("studio.chapters.reorderOff")}</span>
                <Button variant="text" size="compact" className="-ms-3" onClick={() => onViewChange(DEFAULT_VIEW)}>
                  {t("studio.chapters.reorderShowAll")}
                </Button>
              </p>
            )
          ))}

        {entries.length === 0 ? (
          <EmptyState
            icon={SearchX}
            titleAs="h3"
            title={t("studio.chapters.noMatchTitle")}
            description={t("studio.chapters.noMatchMessage")}
            action={
              <Button variant="tonal" size="compact" onClick={() => onViewChange(DEFAULT_VIEW)}>
                {t("studio.chapters.clearFilters")}
              </Button>
            }
          />
        ) : (
          <ol ref={listRef} aria-label={t("studio.chapters.list")} className="flex flex-col divide-y divide-outline-variant">
            {entries.map(({ chapter, index }) => (
              <ChapterItem
                key={chapter.id}
                chapter={chapter}
                title={titleOf(chapter)}
                href={`/dashboard/works/${workId}/chapters/${chapter.id}/edit`}
                lock={lockOf(chapter)}
                reorderable={reorderable}
                dragging={drag.dragging === index}
                handleRef={(element) => {
                  if (element) handles.current.set(chapter.id, element);
                  else handles.current.delete(chapter.id);
                }}
                handleHintId={hintId}
                onHandlePointerDown={(event) => drag.start(event, index)}
                onHandleKeyDown={(event) => onHandleKeyDown(event, index)}
                onDelete={onDelete}
                style={reorderable ? drag.styleOf(index) : undefined}
                now={now}
              />
            ))}
          </ol>
        )}

        {orderDirty && (
          <SaveBar note={t("studio.chapters.orderChanged")}>
            <Button loading={savingOrder} onClick={onSaveOrder} className="w-full sm:w-auto">
              {t("studio.chapters.saveOrder")}
            </Button>
            <Button variant="text" icon={Undo2} mirror onClick={onUndoOrder} disabled={savingOrder} className="w-full sm:w-auto">
              {t("studio.chapters.undoOrder")}
            </Button>
          </SaveBar>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-title-md text-on-surface lg:text-title-lg">
            {t("studio.chapters.title")}
          </h2>
          {ordered.length > 0 && <p className="text-body-sm text-on-surface-variant">{facts.join(" · ")}</p>}
        </div>
        {chapters.length > 0 && newChapter}
      </div>
      {body}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
};

export default ChaptersPanel;
