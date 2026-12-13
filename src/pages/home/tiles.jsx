import NovelTile from "../../ui/novel/NovelTile";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";

/** A novel as a home shelf tile (renderItem of HomeShelf): the cover, the title (two lines kept) and its author. */
export const novelTile = (novel) => (
  <NovelTile
    key={novel.id}
    href={`/novel/${novel.slug}`}
    title={novel.title}
    coverUrl={novel.coverImageUrl}
    meta={novel.author?.displayName}
    sizes={COVER_SIZES.shelf}
    reserveTitle
  />
);
