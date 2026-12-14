import { useTranslation } from "react-i18next";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import CoverGrid from "../../ui/novel/CoverGrid";

/** The studio's grid while her novels load: covers, two title lines, the pills and the numbers, as WorkCard draws them. */
const WorkSkeletonGrid = ({ itemCount = 12 }) => {
  const { t } = useTranslation();
  return (
    <SkeletonRegion label={t("studio.dashboard.loading")}>
      <CoverGrid>
        {Array.from({ length: itemCount }, (_, index) => (
          <span key={index} className="flex flex-col">
            <Skeleton variant="cover" className="w-full" />
            <Skeleton variant="text" lines={2} className="mt-2 text-title-sm" />
            <Skeleton className="mt-1 h-6 w-14 rounded-badge" />
            <Skeleton variant="text" className="mt-2 w-2/3 text-label-md" />
          </span>
        ))}
      </CoverGrid>
    </SkeletonRegion>
  );
};

export default WorkSkeletonGrid;
