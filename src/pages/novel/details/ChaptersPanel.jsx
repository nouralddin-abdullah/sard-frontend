import { useState } from "react";
import { ArrowUpDown, BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import ChapterRow from "../../../ui/novel/ChapterRow";
import { formatDate, formatNumber } from "../../../ui/format";
import { chapterDate } from "../../../utils/chapter-date";
import { getTimeAgo } from "../../../utils/date";
import EarlyAccessBanner from "./EarlyAccessBanner";
import { chapterPath, chapterRows } from "./novel-page";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** When a chapter came out: «منذ 3 أيام» within a week, else the day («2 يونيو 2026»). */
const cameOut = (iso) => {
  if (!iso) return "";
  return Date.now() - Date.parse(iso) < WEEK ? getTimeAgo(iso) : formatDate(iso);
};

/**
 * «الفصول»: the chapters in the author's order (or newest first), each a real link (ChapterRow): its title, when it
 * came out (an early-access chapter: when it becomes free for everyone, if the author set it), its views, a lock for
 * early access she hasn't unlocked (a click opens the subscription sheet; the link itself opens the reader, which says
 * the chapter is locked), the chapters she read in the quiet tone and «تقرأ الآن» on the one she stopped at. The early
 * access offer sits above the list.
 */
const ChaptersPanel = ({ novel, query, progress, privilege, isAuthor, onSubscribe }) => {
  const { t } = useTranslation();
  const [newestFirst, setNewestFirst] = useState(false);
  const chapters = query.data ?? [];

  if (query.isPending) {
    return (
      <SkeletonRegion className="flex flex-col pt-2">
        {[0, 1, 2, 3, 4].map((row) => (
          <span key={row} className="flex min-h-14 items-center gap-3 py-3">
            <Skeleton variant="text" className="flex-1 text-body-lg" />
            <Skeleton variant="text" className="w-20 text-body-sm" />
          </span>
        ))}
      </SkeletonRegion>
    );
  }
  if (query.error) {
    return <ErrorRetryPanel error={query.error} message={t("novel.chapters.loadFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} className="mt-4" />;
  }
  if (chapters.length === 0) {
    return <EmptyState icon={BookOpen} title={t("novel.chapters.empty")} description={t("novel.chapters.emptyHint")} />;
  }

  const subscribed = Boolean(privilege?.isSubscribed);
  const rows = chapterRows(chapters, { progress, subscribed, newestFirst });
  const order = newestFirst ? t("novel.chapters.newest") : t("novel.chapters.oldest");

  return (
    <div className="flex flex-col gap-2 pt-4">
      {!isAuthor && privilege && <EarlyAccessBanner privilege={privilege} onSubscribe={onSubscribe} />}
      <div className="flex min-h-12 items-center justify-between gap-3">
        <p className="text-body-sm text-on-surface-variant">
          {t("novel.chapters.count", { count: chapters.length, formatted: formatNumber(chapters.length) })}
        </p>
        <Button
          variant="text"
          size="compact"
          icon={ArrowUpDown}
          aria-label={t("novel.chapters.sort", { order })}
          onClick={() => setNewestFirst((value) => !value)}
          className="-me-3"
        >
          {order}
        </Button>
      </div>
      <ol className="-mx-4 divide-y divide-outline-variant">
        {rows.map(({ chapter, current, read, locked }) => {
          const unlocks = locked && chapter.unlocksAt ? formatDate(chapter.unlocksAt) : "";
          const date = chapterDate(chapter);
          return (
            <li key={chapter.id}>
              <ChapterRow
                href={chapterPath(novel.slug, chapter.id)}
                title={chapter.title?.trim() || t("novel.untitledChapter")}
                date={unlocks ? t("novel.chapters.unlocksOn", { date: unlocks }) : cameOut(date)}
                dateTime={unlocks ? undefined : date ?? undefined}
                views={locked ? undefined : chapter.viewsCount}
                locked={locked}
                read={read}
                current={current}
                onClick={
                  locked && privilege?.isEnabled && !isAuthor
                    ? (event) => {
                        event.preventDefault();
                        onSubscribe();
                      }
                    : undefined
                }
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default ChaptersPanel;
