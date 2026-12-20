import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useAuthorNovels } from "../../../hooks/novel/useAuthorNovels";
import { useGetNovelRecommendations } from "../../../hooks/novel/useGetNovelRecommendations";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import SectionHeader from "../../../ui/SectionHeader";
import { formatNumber } from "../../../ui/format";
import NovelTile from "../../../ui/novel/NovelTile";
import Shelf from "../../../ui/novel/Shelf";
import ShelfSkeleton from "../../../ui/novel/ShelfSkeleton";
import { COVER_SIZES } from "../../../ui/novel/cover-sizes";
import { displayNovelTitle } from "../../../utils/seo";
import { RECOMMENDATIONS, SIMILAR_SHELF_SIZE, authorShelf, novelPath, similarShelf } from "./novel-page";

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
