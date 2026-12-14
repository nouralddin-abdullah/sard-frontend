import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useAuthorNovels } from "../../../hooks/novel/useAuthorNovels";
import { useGetNovelRecommendations } from "../../../hooks/novel/useGetNovelRecommendations";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import SectionHeader from "../../../ui/SectionHeader";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatNumber } from "../../../ui/format";
import NovelTile from "../../../ui/novel/NovelTile";
import Shelf from "../../../ui/novel/Shelf";
import { COVER_SIZES } from "../../../ui/novel/cover-sizes";
import { displayNovelTitle } from "../../../utils/seo";
import { SIMILAR_SHELF_SIZE, authorShelf, novelPath, similarShelf } from "./novel-page";

// Recommendations asked for: room for the six once the author's own and those without chapters are left out.
const RECOMMENDATIONS = 12;

/** A shelf while it loads: tiles as wide as the shelf's, so nothing under it moves when it arrives. */
const ShelfSkeleton = () => (
  <SkeletonRegion className="-mx-4 flex gap-3 overflow-hidden px-4 py-1 md:-mx-6 md:gap-4 md:px-6 lg:-mx-8 lg:px-8">
    {Array.from({ length: 6 }, (_, index) => (
      <span key={index} className="flex w-28 shrink-0 flex-col md:w-32 lg:w-37">
        <Skeleton variant="cover" />
        <Skeleton variant="text" lines={2} className="mt-2 text-title-sm" />
        <Skeleton variant="text" className="w-2/3 text-body-sm" />
      </span>
    ))}
  </SkeletonRegion>
);

/** One shelf: its novels as tiles, a skeleton while loading, the error with a retry, nothing when it loaded empty. */
const NovelShelf = ({ title, items, loading, error, onRetry }) => {
  const { t } = useTranslation();
  const headingId = useId();
  if (items.length) {
    return (
      <Shelf title={title}>
        {items.map((item) => {
          const chapters = Number(item.chapterCount) || 0;
          return (
            <NovelTile
              key={item.id}
              href={novelPath(item.slug)}
              title={displayNovelTitle(item.title)}
              coverUrl={item.coverImageUrl}
              meta={t("novel.chapters.count", { count: chapters, formatted: formatNumber(chapters) })}
              sizes={COVER_SIZES.shelf}
              reserveTitle
            />
          );
        })}
      </Shelf>
    );
  }
  if (!loading && !error) return null;
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={title} />
      {loading ? <ShelfSkeleton /> : <ErrorRetryPanel error={error} onRetry={onRetry} />}
    </section>
  );
};

/**
 * The links to other novels, as the SEO worker shows them (docs/seo/spa-followups.md §5b): «روايات أخرى نشرها {account}»
 * (its other novels with chapters, newest first, up to 12; «نشرها» because the account is often an uploader) and
 * «روايات مشابهة» (six recommended novels with chapters, never the author's own). Each novel is a real link with its
 * displayed title. The similar shelf waits for the author's novels, so no cover moves when those are taken out.
 */
const NovelShelves = ({ novel, className }) => {
  const { t } = useTranslation();
  const works = useAuthorNovels(novel.author?.id);
  const recommendations = useGetNovelRecommendations(novel.id, RECOMMENDATIONS, true);
  const byAuthor = authorShelf(works.data, novel);
  const authorPending = Boolean(novel.author?.id) && works.isPending;
  const similar = authorPending ? [] : similarShelf(recommendations.data, novel, byAuthor, SIMILAR_SHELF_SIZE);
  const name = novel.author?.displayName?.trim() || novel.author?.userName || "";

  return (
    <div className={className}>
      <div className="flex flex-col gap-7 lg:gap-10">
        {name && (
          <NovelShelf
            title={t("novel.shelves.byAuthor", { name })}
            items={byAuthor}
            loading={authorPending}
            error={works.error}
            onRetry={() => works.refetch()}
          />
        )}
        <NovelShelf
          title={t("novel.shelves.similar")}
          items={similar}
          loading={authorPending || recommendations.isPending}
          error={recommendations.error}
          onRetry={() => recommendations.refetch()}
        />
      </div>
    </div>
  );
};

export default NovelShelves;
