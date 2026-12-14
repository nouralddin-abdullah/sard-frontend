import { cx } from "../../utils/cx";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";

// The home's loading shapes (docs/design/web-design-system.md §11.12): each the size of what replaces it, so nothing
// under it moves when the data arrives.

/** A shelf's covers while it loads: tiles as wide as the shelf's (112, 128 from md, 148 from lg), two title lines and a meta line. */
export const ShelfSkeleton = ({ progress = false }) => (
  <SkeletonRegion className="-mx-4 flex gap-3 overflow-hidden px-4 py-1 md:-mx-6 md:gap-4 md:px-6 lg:-mx-8 lg:px-8">
    {Array.from({ length: 8 }, (_, index) => (
      <span key={index} className="flex w-28 shrink-0 flex-col md:w-32 lg:w-37">
        <Skeleton variant="cover" />
        {progress && <span className="mt-2 block h-0.75 rounded-full bg-surface-container-highest" />}
        <Skeleton variant="text" lines={2} className="mt-2 text-title-sm" />
        <Skeleton variant="text" className="w-2/3 text-body-sm" />
      </span>
    ))}
  </SkeletonRegion>
);

/** «مختارات لك» while it loads: the mosaic's two groups (a tall cover and four small ones), as PicksMosaic lays them out. */
export const PicksSkeleton = () => (
  <SkeletonRegion className="grid gap-3 lg:grid-cols-2 lg:gap-4">
    {[0, 1].map((group) => (
      <span key={group} className="grid grid-cols-4 gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={cx("block", index === 0 && "col-span-2 row-span-2")}>
            <Skeleton variant="cover" className={index === 0 ? "aspect-auto size-full" : undefined} />
          </span>
        ))}
      </span>
    ))}
  </SkeletonRegion>
);

/** «الأعلى على الإطلاق» while it loads: ten rows shaped like RankedItem (rank, 48 cover, two title lines, author, stats). */
export const RankedSkeleton = () => (
  <SkeletonRegion className="grid gap-x-8 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5">
    {Array.from({ length: 10 }, (_, index) => (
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
