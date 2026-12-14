import { Award, Coins, Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../../../ui/Icon";

const ICONS = { prize: Award, points: Coins, views: Eye };

/**
 * What the stats' icons mean, written once over a list (the old table's header said «النقاط» and «مشاهدات المسابقة»):
 * each icon beside its word, in body-sm variant. `items` are prize, points and views, in the order the rows show them.
 */
const StatsLegend = ({ items = ["points", "views"], className }) => {
  const { t } = useTranslation();
  return (
    <p className={className}>
      <span className="sr-only">{t("contest.entries.legend.label")}: </span>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-on-surface-variant">
        {items.map((item) => (
          <span key={item} className="inline-flex items-center gap-1">
            <Icon icon={ICONS[item]} size={16} />
            {t(`contest.entries.legend.${item}`)}
          </span>
        ))}
      </span>
    </p>
  );
};

export default StatsLegend;
