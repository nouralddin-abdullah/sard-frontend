import { useId, useState } from "react";
import { NotebookPen, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetCompetitionNovels } from "../../../hooks/competition/useGetCompetitionNovels";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import ErrorState from "../../../ui/ErrorState";
import { formatNumber } from "../../../ui/format";
import LoadMore from "../../../ui/LoadMore";
import SegmentedControl from "../../../ui/SegmentedControl";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import CoverGrid from "../../../ui/novel/CoverGrid";
import NovelTile from "../../../ui/novel/NovelTile";
import EntryRow from "./EntryRow";
import EntryStats from "./EntryStats";
import StatsLegend from "./StatsLegend";
import { emptyEntries, entryRank, flattenEntries } from "./competition-state";

const SORTS = ["top", "newest"];
const PAGE_SIZE = 20;

const novelPath = (entry) => `/novel/${encodeURIComponent(entry.novelSlug)}`;
const authorName = (entry) => entry.author?.displayName || entry.author?.userName || "";

/** The ranking while it loads: rows shaped like RankedItem. */
const RankedSkeleton = () => (
  <SkeletonRegion className="grid gap-x-8 lg:grid-cols-2">
    {Array.from({ length: 6 }, (_, index) => (
      <span key={index} className="flex items-center gap-3 py-2">
        <span className="w-8 shrink-0" />
        <Skeleton variant="cover" className="w-12 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Skeleton variant="text" className="text-title-sm" />
          <Skeleton variant="text" className="w-1/2 text-body-sm" />
          <Skeleton variant="text" className="w-1/3 text-label-md" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/** The newest entries while they load: a grid of covers and their two lines. */
const GridSkeleton = () => (
  <SkeletonRegion className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 md:gap-x-4 lg:grid-cols-6 xl:grid-cols-7 xl:gap-x-5">
    {Array.from({ length: 7 }, (_, index) => (
      <span key={index} className="flex flex-col">
        <Skeleton variant="cover" />
        <Skeleton variant="text" lines={2} className="mt-2 text-title-sm" />
        <Skeleton variant="text" className="w-2/3 text-body-sm" />
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * «المشاركات»: every novel in the competition (GET /api/competition/{id}/novels), in either order, as before: «الأكثر
 * نقاطاً» as the ranking (EntryRow: rank by weight, the cover, the title, the author's name linking to her profile, the
 * points and the views since joining, which a legend names) and «الأحدث» as a CoverGrid of the novels (NovelTile, the
 * author under the title). Each is a real link to the novel. The order is in-page state (no new URL parameter); each
 * order keeps its own loaded pages, 20 at a time with «عرض المزيد». A failure says so with a retry, never "no entries".
 * With none, it says what fits the state: none yet (and she can be the first) while it takes entries, nobody joined once
 * it is closed; and there is no order to choose.
 */
const CompetitionEntries = ({ competition, canJoin, onJoin }) => {
  const { t } = useTranslation();
  const id = useId();
  const [sort, setSort] = useState("top");
  const query = useGetCompetitionNovels(competition.id, { sortBy: sort, pageSize: PAGE_SIZE });
  const entries = flattenEntries(query.data?.pages);
  const total = Number(query.data?.pages?.[0]?.totalItemsCount);
  // The order only matters when there is something to order: the competition has entries (by its count, so the switch
  // doesn't appear late), or some have loaded.
  const hasEntries = Number(competition.participantCount) > 0 || entries.length > 0;
  const joinButton = canJoin && (
    <Button variant="primary" size="compact" icon={NotebookPen} onClick={onJoin}>
      {entries.length ? t("contest.joinWithNovel") : t("contest.joinFirst")}
    </Button>
  );

  let body;
  if (query.isPending) {
    body = sort === "top" ? <RankedSkeleton /> : <GridSkeleton />;
  } else if (query.isError && !entries.length) {
    body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  } else if (!entries.length) {
    // Upcoming or open: none yet, they will come (and she can be the first). Judging or ended: nobody joined, plainly.
    const open = emptyEntries(competition) === "notYet";
    body = (
      <EmptyState
        icon={Users}
        title={open ? t("contest.entries.empty") : t("contest.entries.emptyClosed")}
        description={open ? t("contest.entries.emptyMessage") : undefined}
        action={joinButton || undefined}
      />
    );
  } else if (sort === "top") {
    body = (
      <ol aria-label={t("contest.entries.listTop")} className="grid gap-x-8 lg:grid-cols-2">
        {entries.map((entry, index) => (
          <li key={entry.novelId ?? entry.id} className="min-w-0">
            <EntryRow
              rank={entryRank(entry, index)}
              href={novelPath(entry)}
              title={entry.novelTitle}
              coverUrl={entry.novelCoverImageUrl}
              author={entry.author}
              stats={<EntryStats points={entry.totalPoints} views={entry.competitionViews} />}
            />
          </li>
        ))}
      </ol>
    );
  } else {
    body = (
      <CoverGrid label={t("contest.entries.listNewest")}>
        {entries.map((entry) => (
          <NovelTile
            key={entry.novelId ?? entry.id}
            href={novelPath(entry)}
            title={entry.novelTitle}
            coverUrl={entry.novelCoverImageUrl}
            meta={authorName(entry)}
          />
        ))}
      </CoverGrid>
    );
  }

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
        <div className="flex min-w-0 flex-col">
          <h2 id={id} className="text-title-md text-on-surface lg:text-title-lg">
            {t("contest.entries.title")}
          </h2>
          {Number.isFinite(total) && total > 0 && (
            <p className="text-body-sm text-on-surface-variant">
              {t("contest.entries.total", { count: total, formatted: formatNumber(total) })}
            </p>
          )}
        </div>
        {hasEntries && (
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label={t("contest.entries.sortLabel")}
              value={sort}
              onChange={setSort}
              options={SORTS.map((value) => ({ value, label: t(`contest.entries.sort.${value}`) }))}
            />
            {entries.length > 0 && joinButton}
          </div>
        )}
      </div>
      {sort === "top" && entries.length > 0 && <StatsLegend className="-mt-2" />}
      {body}
      {entries.length > 0 && (
        <LoadMore
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages?.length ?? 1}
          loadedCount={entries.length}
        />
      )}
    </section>
  );
};

export default CompetitionEntries;
