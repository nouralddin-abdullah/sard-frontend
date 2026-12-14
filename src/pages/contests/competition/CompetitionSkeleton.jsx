import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";

/**
 * The competition page while it loads: the hero's shapes (the poster, the status, the name, two lines, the button) and
 * the three detail cards, so nothing moves when it arrives. `title` is the page's h1 meanwhile, for screen readers.
 */
const CompetitionSkeleton = ({ title }) => (
  <div>
    <h1 className="sr-only">{title}</h1>
    <SkeletonRegion className="flex flex-col gap-10 lg:gap-14">
      <span className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center lg:gap-12">
        <Skeleton variant="cover" className="w-32 md:w-48 lg:w-60" />
        <span className="flex flex-col gap-3">
          <Skeleton className="h-7 w-28 rounded-badge" />
          <Skeleton variant="text" className="w-1/2 text-headline-lg lg:text-display-sm" />
          <Skeleton variant="text" lines={2} className="max-w-text text-body-lg" />
          <Skeleton className="mt-2 h-12 w-40 rounded-full" />
        </span>
      </span>
      <span className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-48" />
        ))}
      </span>
    </SkeletonRegion>
  </div>
);

export default CompetitionSkeleton;
