import Skeleton from "../Skeleton";
import SkeletonRegion from "../SkeletonRegion";

/**
 * A Shelf while it loads: six tiles as wide as the shelf's (cover, two title lines, a meta line), running into the page
 * gutters as the shelf does, so nothing under it moves when it arrives.
 */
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

export default ShelfSkeleton;
