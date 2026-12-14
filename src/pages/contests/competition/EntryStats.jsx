import { Coins, Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatCompact, formatNumber } from "../../../ui/format";
import Stat from "../../../ui/novel/Stat";

/** An entry's points and its views since it joined, as stats with a spoken name («النقاط: 120 نقطة»). */
const EntryStats = ({ points, views }) => {
  const { t } = useTranslation();
  const pointCount = Number(points) || 0;
  const viewCount = Number(views) || 0;
  const pointsText = t("ui.supporter.points", { count: pointCount, formatted: formatNumber(pointCount) });
  const viewsText = t("contest.entries.views", { count: viewCount, formatted: formatNumber(viewCount) });
  return (
    <>
      <Stat icon={Coins} value={formatCompact(pointCount)} label={t("contest.entries.pointsLabel", { points: pointsText })} />
      <Stat icon={Eye} value={formatCompact(viewCount)} label={t("contest.entries.viewsLabel", { views: viewsText })} />
    </>
  );
};

export default EntryStats;
