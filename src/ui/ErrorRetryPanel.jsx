import { CircleAlert, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import Button from "./Button";
import Icon from "./Icon";
import { errorMessage, isOffline } from "./error-message";

/**
 * One part of a page failed while the rest loaded (docs/design/web-design-system.md §11.12): a surface-container card
 * row with the icon, the message and a «إعادة المحاولة» text button at the end (under the message when it doesn't fit
 * beside it). Never "no items" for a failed query.
 */
const ErrorRetryPanel = ({ error, message, onRetry, retrying = false, className }) => {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className={cx(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card bg-surface-container py-2 ps-4 pe-2",
        className
      )}
    >
      <span className="flex min-w-0 flex-1 basis-48 items-center gap-3 py-2">
        <Icon icon={isOffline(error) ? WifiOff : CircleAlert} size={20} className="text-on-surface-variant" />
        <span className="text-body-md text-on-surface">{errorMessage(error) ?? message ?? t("ui.loadFailed")}</span>
      </span>
      {onRetry && (
        <Button variant="text" size="compact" loading={retrying} onClick={onRetry} className="ms-auto">
          {t("ui.retry")}
        </Button>
      )}
    </div>
  );
};

export default ErrorRetryPanel;
