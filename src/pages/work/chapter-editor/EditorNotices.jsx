import { CircleAlert, Copy, History, RotateCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import { formatNumber } from "../../../ui/format";

/**
 * A write that didn't go through, or a chapter that can't be sent as it is (docs/design/web-design-system.md §11.12,
 * the inline error banner): what didn't happen, why (the API's Arabic words, or the rule), and that her text is still
 * here. It sits under the sticky toolbar, so it stays in view however far down she writes, until the next write
 * succeeds or she hides it. «إعادة المحاولة» where trying again can help (no connection, the server's failure).
 */
export const ProblemBanner = ({ problem, onRetry, onDismiss }) => {
  const { t } = useTranslation();
  if (!problem) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-input bg-error-container p-3 text-body-md text-on-error-container">
      <Icon icon={CircleAlert} size={20} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{problem.title}</p>
        <p>{problem.message}</p>
        <p>{t("studio.editor.textKept")}</p>
        {problem.retry && (
          <Button variant="text" size="compact" icon={RotateCw} onClick={onRetry} className="-ms-3 mt-1">
            {t("ui.retry")}
          </Button>
        )}
      </div>
      <IconButton icon={X} size="compact" label={t("studio.editor.dismiss")} onClick={onDismiss} className="-my-1 -me-1" />
    </div>
  );
};

/**
 * Her own copy, kept aside when the saved one was loaded in its place (after a conflict, or «العودة إلى النسخة
 * المحفوظة»): nothing she wrote is lost while the page is open. She restores it (what is in the editor then goes aside
 * in its turn, if she changed it), copies it, or lets it go (confirmed). `count` is how many copies are aside, the
 * newest first.
 */
export const AsideBanner = ({ count, onRestore, onCopy, onDiscard }) => {
  const { t } = useTranslation();
  if (!count) return null;
  const older = count - 1;
  return (
    <section
      aria-labelledby="chapter-aside-title"
      className="flex items-start gap-3 rounded-card bg-surface-container p-4 lg:p-5"
    >
      <Icon icon={History} size={20} mirror className="mt-0.5 text-on-surface-variant" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="chapter-aside-title" className="text-title-sm text-on-surface">
          {t("studio.editor.asideTitle")}
          {older > 0 && (
            <span className="font-normal text-on-surface-variant">
              {" "}
              {t("studio.editor.asideOlder", { count: older, formatted: formatNumber(older) })}
            </span>
          )}
        </h2>
        <p className="text-body-md text-on-surface-variant">{t("studio.editor.asideMessage")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="outlined" size="compact" onClick={onRestore}>
            {t("studio.editor.asideRestore")}
          </Button>
          <Button variant="text" size="compact" icon={Copy} onClick={onCopy}>
            {t("studio.editor.asideCopy")}
          </Button>
          <Button variant="destructive" size="compact" onClick={onDiscard}>
            {t("studio.editor.asideDiscard")}
          </Button>
        </div>
      </div>
    </section>
  );
};
