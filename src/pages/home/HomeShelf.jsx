import { useId } from "react";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import SectionHeader from "../../ui/SectionHeader";
import Shelf from "../../ui/novel/Shelf";
import { ShelfSkeleton } from "./HomeSkeletons";

/**
 * A home rail (the app's _Section around a NovelShelf): its heading, then the shelf; a skeleton of the same size while
 * it loads; ErrorRetryPanel when it failed (never an empty shelf for a failure); nothing at all when it loaded empty.
 * `items` are rendered with `renderItem` (a NovelTile, or a continue-reading tile).
 */
const HomeShelf = ({ title, as = "h2", href, seeAllLabel, items, loading, error, onRetry, renderItem, progress = false }) => {
  const headingId = useId();
  if (items?.length) {
    return (
      <Shelf title={title} as={as} href={href} seeAllLabel={seeAllLabel}>
        {items.map(renderItem)}
      </Shelf>
    );
  }
  if (!loading && !error) return null;
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={title} as={as} />
      {loading ? <ShelfSkeleton progress={progress} /> : <ErrorRetryPanel error={error} onRetry={onRetry} />}
    </section>
  );
};

export default HomeShelf;
