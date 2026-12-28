import { memo } from "react";
import { BookOpen, CircleCheck, Eye, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import Chip from "../../../ui/Chip";
import Icon from "../../../ui/Icon";
import Skeleton from "../../../ui/Skeleton";
import AuthorLine from "../../../ui/novel/AuthorLine";
import { formatCompact, formatDate, formatNumber, formatScore } from "../../../ui/format";
import { translateGenre } from "../../../utils/translate-genre";
import { genrePath, novelStatus } from "./novel-page";

/**
 * One of the four header stats, as in the app (sard-app docs/design-system.md: «a value over its label, hairlines
 * between»): the value (an optional 16 icon, title-sm) over its label (body-sm, on-surface-variant). Screen readers hear
 * `spoken` instead («4.82 ألف قراءة»).
 */
const Stat = ({ icon, value, label, spoken }) => (
  <li className="flex min-w-0 flex-col items-center gap-0.5 px-1 text-center [&+&]:border-s [&+&]:border-outline-variant">
    <span aria-hidden="true" className="inline-flex max-w-full items-center gap-1 text-title-sm text-on-surface">
      {icon}
      <span className="truncate tabular-nums">{value}</span>
    </span>
    <span aria-hidden="true" className="max-w-full truncate text-body-sm text-on-surface-variant">
      {label}
    </span>
    <span className="sr-only">{spoken}</span>
  </li>
);

/**
 * The novel's header text (docs/design/page-inventory.md Phase 1B): the h1 (the title, the page's only h1), the author
 * (a link to the profile), the genres as link chips, the stats: views, rating (with the number of reviews), chapters
 * and status, and under them «آخر تحديث: …», when the newest chapter came out (`lastUpdate`: latestChapterDate; the
 * reader's own day, as the chapter list's dates (ChaptersPanel), with the exact UTC instant in <time dateTime>; a line
 * of skeleton while the chapters load, nothing without one). Centered on phones, at the start from lg.
 */
const NovelHeading = ({ novel, chapterCount, lastUpdate = null, updatePending = false }) => {
  const { t } = useTranslation();
  const genres = (novel.genresList ?? []).filter((genre) => genre?.slug);
  const views = Number(novel.totalViews) || 0;
  const reviews = Number(novel.reviewCount) || 0;
  const rated = reviews > 0 && Number(novel.totalAverageScore) > 0;
  const status = novelStatus(novel);
  const statusText = t(`novel.status.${status}`);

  return (
    <header className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-start">
      <h1 className="max-w-full text-headline-sm break-words text-on-surface lg:text-headline-lg">{novel.title}</h1>
      {novel.author?.displayName && (
        <AuthorLine
          name={novel.author.displayName}
          username={novel.author.userName}
          avatarUrl={novel.author.profilePhoto}
          worn={novel.author.badge}
          frame={novel.author.frame}
          className="max-w-full"
        />
      )}
      {genres.length > 0 && (
        <ul aria-label={t("novel.genres")} className="flex flex-wrap justify-center gap-2 py-2 lg:justify-start">
          {genres.map((genre) => (
            <li key={genre.slug}>
              <Chip href={genrePath(genre.slug)}>{translateGenre(genre.name)}</Chip>
            </li>
          ))}
        </ul>
      )}
      <ul aria-label={t("novel.stats.label")} className="mt-1 grid w-full max-w-md grid-cols-4">
        <Stat
          icon={<Icon icon={Eye} size={16} className="text-on-surface-variant" />}
          value={formatCompact(views)}
          label={t("novel.stats.views")}
          spoken={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
        />
        <Stat
          icon={rated ? <Icon icon={Star} size={16} className="fill-current text-on-surface" /> : null}
          value={rated ? formatScore(novel.totalAverageScore) : t("novel.stats.new")}
          label={t("novel.stats.reviews", { count: reviews, formatted: formatNumber(reviews) })}
          spoken={
            rated
              ? `${t("ui.rating.label", { score: formatScore(novel.totalAverageScore) })}، ${t("novel.stats.reviews", { count: reviews, formatted: formatNumber(reviews) })}`
              : t("novel.stats.noRating")
          }
        />
        <Stat
          icon={<Icon icon={BookOpen} size={16} className="text-on-surface-variant" />}
          value={formatNumber(chapterCount)}
          label={t("novel.stats.chapters")}
          spoken={t("novel.chapters.count", { count: chapterCount, formatted: formatNumber(chapterCount) })}
        />
        <Stat
          icon={status === "complete" ? <Icon icon={CircleCheck} size={16} className="text-on-surface" /> : null}
          value={statusText}
          label={t("novel.stats.status")}
          spoken={t("novel.stats.statusSpoken", { status: statusText })}
        />
      </ul>
      {lastUpdate ? (
        <p className="text-body-sm text-on-surface-variant">
          {t("novel.lastUpdate")}{" "}
          <time dateTime={lastUpdate} className="whitespace-nowrap">
            {formatDate(lastUpdate)}
          </time>
        </p>
      ) : (
        updatePending && <Skeleton variant="text" className="w-40 text-body-sm" />
      )}
    </header>
  );
};

// Re-rendered only when the novel, the chapter count or the last update changes.
export default memo(NovelHeading);
