import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import SearchField from "../../../ui/SearchField";
import Sheet from "../../../ui/Sheet";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import ChapterRow from "../../../ui/novel/ChapterRow";
import { formatDate, formatNumber } from "../../../ui/format";
import { matchKey } from "../../../utils/arabic-text";
import { chapterDate } from "../../../utils/chapter-date";
import { getTimeAgo } from "../../../utils/date";
import { chapterHref, sameId } from "./reader";

const WEEK = 7 * 24 * 60 * 60 * 1000;
// From this many chapters the list gets a search by title (the app's reader: long lists only).
const SEARCH_FROM = 20;

/** When a chapter came out: «منذ 3 أيام» within a week, else the day (as the novel page's list). */
const cameOut = (iso) => (!iso ? "" : Date.now() - Date.parse(iso) < WEEK ? getTimeAgo(iso) : formatDate(iso));

/**
 * The novel's chapters over the reader (docs/design/web-design-system.md §11.9; the app's chapter list): a tall bottom
 * sheet on phones, the start drawer (360) from 1024. Each chapter is a real link (ChapterRow) with when it came out and a
 * lock for early access she hasn't unlocked (a click goes through the gate: sign in, or the subscription sheet); the
 * chapter being read has the accent bar, «تقرأ الآن» and is in view when the list opens. Long lists get a search by
 * title (diacritics, alef forms and case don't matter, as in the app); the site adds no number of its own.
 */
const ChapterListPanel = ({ open, onClose, novel, chapter, query, lockedOf, onLocked }) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const list = useRef(null);
  const chapters = useMemo(() => query.data ?? [], [query.data]);
  const key = matchKey(search);
  const shown = useMemo(
    () => (key ? chapters.filter((item) => matchKey(item.title).includes(key)) : chapters),
    [chapters, key]
  );

  // The chapter being read is in view when the list opens (centred, not at the very top).
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      const current = list.current?.querySelector('[aria-current="true"]');
      current?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, query.data]);

  let body;
  if (query.isPending) {
    body = (
      <SkeletonRegion className="flex flex-col">
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <span key={row} className="flex min-h-14 items-center gap-3 px-4 py-3">
            <Skeleton variant="text" className="flex-1 text-body-lg" />
            <Skeleton variant="text" className="w-20 text-body-sm" />
          </span>
        ))}
      </SkeletonRegion>
    );
  } else if (query.error) {
    body = (
      <ErrorRetryPanel
        error={query.error}
        message={t("novel.chapters.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
        className="my-4"
      />
    );
  } else if (chapters.length === 0) {
    body = <EmptyState icon={BookOpen} title={t("novel.chapters.empty")} description={t("novel.chapters.emptyHint")} />;
  } else if (shown.length === 0) {
    body = <EmptyState icon={SearchX} title={t("reader.list.noMatch")} description={t("reader.list.noMatchHint")} />;
  } else {
    body = (
      <ol ref={list} className="-mx-4 divide-y divide-outline-variant md:-mx-6">
        {shown.map((item) => {
          const locked = lockedOf(item);
          const unlocks = locked && item.unlocksAt ? formatDate(item.unlocksAt) : "";
          const date = chapterDate(item);
          return (
            <li key={item.id}>
              <ChapterRow
                href={chapterHref(novel.slug, item.id)}
                title={item.title?.trim() || t("novel.untitledChapter")}
                date={unlocks ? t("novel.chapters.unlocksOn", { date: unlocks }) : cameOut(date)}
                dateTime={unlocks ? undefined : date ?? undefined}
                locked={locked}
                current={sameId(item.id, chapter.id)}
                onClick={(event) => {
                  if (locked) {
                    event.preventDefault();
                    onLocked(item);
                  }
                  onClose();
                }}
                className="md:px-6"
              />
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      drawer="start"
      size="lg"
      title={
        chapters.length
          ? t("reader.list.titleCount", { count: chapters.length, formatted: formatNumber(chapters.length) })
          : t("reader.chapterList")
      }
      initialFocus={chapters.length >= SEARCH_FROM ? undefined : '[aria-current="true"]'}
      bodyClassName="pt-1"
    >
      {chapters.length >= SEARCH_FROM && (
        <div className="sticky top-0 z-10 -mx-4 bg-surface-container-low px-4 pb-3 md:-mx-6 md:px-6">
          <SearchField
            label={t("reader.list.search")}
            placeholder={t("reader.list.search")}
            value={search}
            onChange={setSearch}
            onSubmit={() => {}}
          />
        </div>
      )}
      {body}
    </Sheet>
  );
};

export default ChapterListPanel;
