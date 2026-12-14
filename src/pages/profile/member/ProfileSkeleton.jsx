import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";

/**
 * The profile's shape while it loads (the app's ProfileSkeleton): the banner, the avatar over its edge, the name, bio
 * and counts, then the tabs and a few posts; on desktop the two columns of the page.
 */
const ProfileSkeleton = () => (
  <SkeletonRegion>
    <Skeleton className="-mx-4 h-28 rounded-none sm:h-36 md:mx-0 md:h-44 md:rounded-card lg:h-52" />
    <span className="block lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[20rem_minmax(0,1fr)]">
      <span className="flex flex-col">
        <span className="-mt-12 block w-fit rounded-full bg-surface p-1 lg:-mt-16">
          <Skeleton variant="avatar" className="size-24 lg:size-32" />
        </span>
        <span className="mt-3 flex flex-col gap-3">
          <Skeleton variant="text" className="w-48 text-headline-sm lg:text-headline-md" />
          <Skeleton variant="text" className="w-28 text-body-md" />
          <Skeleton variant="text" lines={2} className="max-w-text text-body-lg" />
          <span className="flex flex-wrap gap-6">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-10 w-12 rounded-badge" />
            ))}
          </span>
        </span>
      </span>
      <span className="flex flex-col">
        <Skeleton className="mt-6 h-12 rounded-none" />
        <span className="mt-4 flex flex-col gap-6">
          {[0, 1, 2].map((row) => (
            <span key={row} className="flex gap-3">
              <Skeleton variant="avatar" className="size-10 shrink-0" />
              <Skeleton variant="text" lines={3} className="flex-1 text-body-md" />
            </span>
          ))}
        </span>
      </span>
    </span>
  </SkeletonRegion>
);

export default ProfileSkeleton;
