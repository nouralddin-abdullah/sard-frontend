import { Fragment, useId } from "react";
import { useGenreNewest } from "../../hooks/genre/useGenreNewest";
import { useGetGenreNovels } from "../../hooks/genre/useGetGenreNovels";
import Anchor from "../../ui/Anchor";
import Skeleton from "../../ui/Skeleton";
import SectionHeader from "../../ui/SectionHeader";
import NovelTile from "../../ui/novel/NovelTile";
import Shelf from "../../ui/novel/Shelf";
import ShelfSkeleton from "../../ui/novel/ShelfSkeleton";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import {
  GENRE_COMPLETE_ASKED,
  completeNotListed,
  displayNovelTitle,
  genreCompleteHeading,
  genreMostRead,
  genreNewestHeading,
  newestNotListed,
} from "../../utils/seo";
import { novelPath } from "../novel/details/novel-page";
import { DEFAULT_SORTING, PAGE_SIZE } from "./genre-params";

/**
 * The sentence under a genre's intro on its first page, as the SEO worker writes it (genreMostRead): «أكثر روايات
 * رومانسية قراءة على سرد: «A» و«B» و«C».», each title a link to its novel. The novels are the default view's first page
 * (most read first), the same request as that view's grid, so it costs nothing there. A line of skeleton while it
 * loads; nothing when it failed or no novel has reads yet.
 */
export const GenreMostRead = ({ genreSlug, genreLabel }) => {
  const query = useGetGenreNovels({
    genreSlug,
    pageNumber: 1,
    pageSize: PAGE_SIZE,
    sorting: DEFAULT_SORTING,
    isCompleted: null,
  });
  if (query.isPending) return <Skeleton variant="text" className="max-w-text text-body-md" />;
  const sentence = query.data ? genreMostRead(genreLabel, query.data.items) : null;
  if (!sentence) return null;
  return (
    <p className="max-w-text text-body-md text-on-surface-variant">
      {sentence.lead}
      {sentence.novels.map((novel, index) => (
        <Fragment key={novel.slug}>
          {index > 0 && " و"}«
          <Anchor href={novelPath(novel.slug)} className="relative text-accent-text hit-target hover:underline">
            {novel.title}
          </Anchor>
          »
        </Fragment>
      ))}
      .
    </p>
  );
};

/** One shelf of a genre page: a skeleton while it loads, nothing when it failed or came back empty. */
const GenreShelf = ({ title, query, items }) => {
  const headingId = useId();
  if (query.isPending) {
    return (
      <section aria-labelledby={headingId}>
        <SectionHeader id={headingId} title={title} />
        <ShelfSkeleton />
      </section>
    );
  }
  if (!items.length) return null;
  return (
    <Shelf title={title}>
      {items.map((novel) => (
        <NovelTile
          key={novel.id}
          href={novelPath(novel.slug)}
          title={displayNovelTitle(novel.title)}
          coverUrl={novel.coverImageUrl}
          meta={novel.author?.displayName}
          sizes={COVER_SIZES.shelf}
          reserveTitle
        />
      ))}
    </Shelf>
  );
};

/**
 * The genre's other novels under its grid, as the SEO worker lists them after its pages (docs/seo/spa-followups.md):
 * «أحدث روايات …» on every page (the genre's six newest novels with a published chapter, by GET /api/search/novels
 * sortBy=Newest, less those the page lists: newestNotListed) and, on the first page of the views that aren't filtered by
 * status, «روايات … مكتملة على سرد» (GET /api/genre/{slug}/novels with genreCompleteQuery's IsCompleted=true, most read
 * first, the first 8 the page doesn't list: completeNotListed). Each loads on its own and leaves the page as it is when
 * it fails. `listed`: the novels of the page's grid.
 */
export const GenreShelves = ({ genreSlug, genreLabel, listed, showComplete }) => {
  const newest = useGenreNewest(genreSlug);
  const complete = useGetGenreNovels({
    genreSlug: showComplete ? genreSlug : null,
    pageNumber: 1,
    // genreCompleteQuery's request (the worker's): PageNumber=1&PageSize=28&Sorting=popular&IsCompleted=true.
    pageSize: GENRE_COMPLETE_ASKED,
    sorting: DEFAULT_SORTING,
    isCompleted: true,
  });
  return (
    // Nothing at all (not even the page's gap) when neither shelf has novels.
    <div className="flex flex-col gap-7 empty:hidden lg:gap-10">
      <GenreShelf
        title={genreNewestHeading(genreLabel)}
        query={newest}
        items={newest.data ? newestNotListed(newest.data, listed) : []}
      />
      {showComplete && (
        <GenreShelf
          title={genreCompleteHeading(genreLabel)}
          query={complete}
          items={completeNotListed(complete.data?.items, listed)}
        />
      )}
    </div>
  );
};
