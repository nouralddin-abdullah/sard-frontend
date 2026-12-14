import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, Eye, List, SearchX, SlidersHorizontal, Star, X } from "lucide-react";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import ChipRow from "../../ui/ChipRow";
import CountBadge from "../../ui/CountBadge";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Icon from "../../ui/Icon";
import LoadMore from "../../ui/LoadMore";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatCompact, formatNumber, formatScore } from "../../ui/format";
import NovelRow from "../../ui/novel/NovelRow";
import Stat from "../../ui/novel/Stat";
import StatusPill from "../../ui/novel/StatusPill";
import { translateGenre } from "../../utils/translate-genre";
import { novelPath } from "../novel/details/novel-page";
import FiltersSheet from "./FiltersSheet";
import { NO_FILTERS, activeChips, activeCount, isNarrowed } from "./search-filters";

// A row's hairline, inset to the text column (64 cover + 12 gap = 76): docs/design/web-design-system.md §11.7. From lg
// the rows run in two columns (lines of synopsis stay readable on a wide screen): no hairline above either first row.
const DIVIDER =
  "relative min-w-0 not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-19 not-first:before:h-px not-first:before:bg-outline-variant lg:nth-2:before:hidden";

/** The list while its first page loads: rows shaped like NovelRow (64 cover, title, author, two synopsis lines, stats). */
export const RowsSkeleton = ({ rows = 5 }) => (
  <SkeletonRegion className="flex flex-col">
    {Array.from({ length: rows }, (_, index) => (
      <span key={index} className="flex gap-3 py-3">
        <Skeleton variant="cover" className="w-16 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <Skeleton variant="text" className="w-2/3 text-title-sm" />
          <Skeleton variant="text" className="w-1/3 text-body-sm" />
          <Skeleton variant="text" lines={2} className="text-body-md" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/** A novel's numbers under its row: status (when not ongoing), reads, rating (once rated) and chapters, each named. */
const NovelStats = ({ novel }) => {
  const { t } = useTranslation();
  const views = Number(novel.totalViews) || 0;
  const score = Number(novel.totalAverageScore) || 0;
  const chapters = Number(novel.chapterCount) || 0;
  return (
    <>
      {/* «مستمرة» is most novels: only a finished or paused one says its status here. */}
      {novel.status !== "Ongoing" && <StatusPill status={novel.status} />}
      <Stat
        icon={Eye}
        value={formatCompact(views)}
        label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
      />
      {score > 0 && (
        <Stat icon={Star} value={formatScore(score)} label={t("ui.rating.label", { score: formatScore(score) })} />
      )}
      {chapters > 0 && (
        <Stat
          icon={List}
          value={formatNumber(chapters)}
          label={t("discover.chapters", { count: chapters, formatted: formatNumber(chapters) })}
        />
      )}
    </>
  );
};

/**
 * Novels from GET /api/search/novels (useSearchNovels, an infinite query): the count and «تصفية وترتيب» (a sheet), the
 * filters that are on as chips that remove them, then NovelRows (cover, title, author, synopsis, numbers) with
 * «عرض المزيد». The same list serves the search results (`searching`) and, without a query, the catalogue of every
 * novel at the end of the browse panel. A failed first page is an error with a retry, never "no results".
 */
const NovelResults = ({ query, filters, onFiltersChange, genres, searching = false, label }) => {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState({ open: false, key: 0 });
  const pages = query.data?.pages ?? [];
  const items = pages.flatMap((page) => page?.items ?? []);
  const total = Number(pages[0]?.totalItemsCount);
  const count = activeCount(filters);

  const chipLabel = (kind, value) => {
    if (kind === "sort") return t("discover.filters.sortChip", { sort: t(`discover.sort.${value}`) });
    if (kind === "completed") return t("discover.filters.completedOnly");
    if (kind === "chapters") return t(`discover.chapterRanges.${value}`);
    return translateGenre(value);
  };
  const chips = activeChips(filters, chipLabel);

  let body;
  if (query.isPending) body = <RowsSkeleton />;
  else if (query.error && !items.length) {
    body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  } else if (!items.length) {
    const narrowed = isNarrowed(filters);
    body = (
      <EmptyState
        icon={searching ? SearchX : BookOpen}
        title={searching ? t("discover.empty.title") : t("discover.empty.catalogueTitle")}
        description={
          searching
            ? narrowed
              ? t("discover.empty.filtered")
              : t("discover.empty.message")
            : t("discover.empty.catalogueMessage")
        }
        action={
          narrowed && (
            <Button variant="tonal" size="compact" onClick={() => onFiltersChange(NO_FILTERS)}>
              {t("discover.filters.clear")}
            </Button>
          )
        }
      />
    );
  } else {
    body = (
      <>
        <ul aria-label={label} className="grid lg:grid-cols-2 lg:gap-x-8">
          {items.map((novel) => (
            <li key={novel.id} className={DIVIDER}>
              <NovelRow
                href={novelPath(novel.slug)}
                title={novel.title}
                coverUrl={novel.coverImageUrl}
                author={novel.author?.displayName}
                synopsis={novel.summary}
                stats={<NovelStats novel={novel} />}
              />
            </li>
          ))}
        </ul>
        <LoadMore
          className="mt-4"
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={pages.length}
          loadedCount={items.length}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 flex-1 text-body-md text-on-surface-variant">
          {Number.isFinite(total) && !query.isPending && !(query.error && !items.length)
            ? t("discover.novelCount", { count: total, formatted: formatNumber(total) })
            : ""}
        </p>
        <Button
          variant="tonal"
          size="compact"
          icon={SlidersHorizontal}
          aria-haspopup="dialog"
          aria-label={count ? t("discover.filters.buttonActive", { count }) : undefined}
          onClick={() => setSheet((state) => ({ open: true, key: state.key + 1 }))}
        >
          <span className="inline-flex items-center gap-2">
            {t("discover.filters.button")}
            {count > 0 && <CountBadge count={count} />}
          </span>
        </Button>
      </div>

      {chips.length > 0 && (
        <div className="flex items-center gap-2">
          <ChipRow label={t("discover.filters.active")} className="min-w-0 flex-1">
            {chips.map((chip) => (
              <Chip
                key={chip.key}
                selected
                aria-pressed={undefined}
                aria-label={t("discover.filters.remove", { label: chip.label })}
                onClick={() => onFiltersChange(chip.without)}
              >
                {chip.label}
                <Icon icon={X} size={16} />
              </Chip>
            ))}
          </ChipRow>
          <Button variant="text" size="compact" onClick={() => onFiltersChange(NO_FILTERS)} className="shrink-0">
            {t("discover.filters.clear")}
          </Button>
        </div>
      )}

      {body}

      {/* Mounted once first opened, then afresh for each opening (its key): the draft starts from the list's filters. */}
      {sheet.key > 0 && (
        <FiltersSheet
          key={sheet.key}
          open={sheet.open}
          onClose={() => setSheet((state) => ({ ...state, open: false }))}
          value={filters}
          genres={genres}
          onApply={(next) => {
            onFiltersChange(next);
            setSheet((state) => ({ ...state, open: false }));
          }}
        />
      )}
    </div>
  );
};

export default NovelResults;
