import { useTranslation } from "react-i18next";
import Sheet from "../../ui/Sheet";
import { formatUtcDate } from "../../ui/format";
import BadgeHead from "./BadgeHead";
import { levelWords } from "./badge-model";

/** A badge of another member's, large: its level, what they earned it for, and the day (the API gives others no hour, so it is the same wherever it is read). */
const EarnedBadgeSheet = ({ badge, open, onClose }) => {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} size="sm" title={<span className="sr-only">{badge.name}</span>} bodyClassName="-mt-12">
      <div className="pb-2">
        <BadgeHead
          image={badge.image}
          name={badge.name}
          level={levelWords(t, badge.level, badge.levels)}
          lines={[{ text: badge.did }, { text: formatUtcDate(badge.earnedAt), quiet: true, small: true }]}
        />
      </div>
    </Sheet>
  );
};

export default EarnedBadgeSheet;
