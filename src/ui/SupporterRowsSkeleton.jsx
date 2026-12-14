import { cx } from "../utils/cx";
import Skeleton from "./Skeleton";
import SkeletonRegion from "./SkeletonRegion";

/** SupporterRow while a ranking loads: `rows` rows of its shape (rank, 40 avatar, name and handle, points and gifts). */
const SupporterRowsSkeleton = ({ rows = 8, className }) => (
  <SkeletonRegion className={cx("flex flex-col", className)}>
    {Array.from({ length: rows }, (_, index) => (
      <span key={index} className="flex min-h-16 items-center gap-3 py-3 pe-2">
        <span className="w-8 shrink-0" />
        <Skeleton variant="avatar" className="size-10 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <Skeleton variant="text" className="w-1/2 text-title-sm" />
          <Skeleton variant="text" className="w-1/3 text-body-sm" />
        </span>
        <span className="flex w-20 shrink-0 flex-col items-end">
          <Skeleton variant="text" className="w-full text-label-lg" />
          <Skeleton variant="text" className="w-2/3 text-label-md" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

export default SupporterRowsSkeleton;
