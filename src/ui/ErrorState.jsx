import { CircleAlert, RotateCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "./Button";
import EmptyState from "./EmptyState";
import { errorMessage, isOffline } from "./error-message";

/**
 * A whole page or section failed (docs/design/web-design-system.md §11.12): the empty state's layout with WifiOff when
 * offline and CircleAlert otherwise, the API's Arabic message (else `message`, else «تعذّر التحميل»), and a tonal
 * «إعادة المحاولة» that calls `onRetry` (the query's refetch). A failure is never shown as an empty list.
 */
const ErrorState = ({ error, message, description, onRetry, retrying = false, className }) => {
  const { t } = useTranslation();
  return (
    <EmptyState
      role="alert"
      icon={isOffline(error) ? WifiOff : CircleAlert}
      title={errorMessage(error) ?? message ?? t("ui.loadFailed")}
      description={description}
      className={className}
      action={
        onRetry && (
          <Button variant="tonal" size="compact" icon={RotateCw} loading={retrying} onClick={onRetry}>
            {t("ui.retry")}
          </Button>
        )
      }
    />
  );
};

export default ErrorState;
