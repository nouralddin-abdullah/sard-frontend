import { CircleCheck, LockOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import { formatNumber } from "../../../ui/format";

/**
 * Early access on the novel page (the app's EarlyAccessBanner): how many chapters are in early access and «اشترك»,
 * which opens the subscription sheet; a subscriber sees a short note instead. Nothing for the author or without early
 * access. privilege: GET /api/novel/{id}/privilege ({ isEnabled, subscriptionCost, lockedChaptersCount, isSubscribed }).
 */
const EarlyAccessBanner = ({ privilege, onSubscribe }) => {
  const { t } = useTranslation();
  if (!privilege?.isEnabled) return null;
  if (privilege.isSubscribed) {
    return (
      <p className="flex items-center gap-2 rounded-card bg-surface-container px-4 py-3 text-body-md text-on-surface">
        <Icon icon={CircleCheck} size={20} />
        {t("novel.earlyAccess.subscribed")}
      </p>
    );
  }
  const count = Number(privilege.lockedChaptersCount) || 0;
  if (count === 0) return null;
  return (
    <div className="flex items-start gap-3 rounded-card bg-surface-container p-4 lg:p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={LockOpen} size={20} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-title-sm text-on-surface">{t("novel.earlyAccess.title")}</p>
          <p className="text-body-md text-on-surface-variant">
            {t("novel.earlyAccess.body", { count, formatted: formatNumber(count) })}
          </p>
        </div>
        <Button variant="outlined" size="compact" onClick={onSubscribe} className="shrink-0">
          {t("novel.earlyAccess.subscribe")}
        </Button>
      </div>
    </div>
  );
};

export default EarlyAccessBanner;
