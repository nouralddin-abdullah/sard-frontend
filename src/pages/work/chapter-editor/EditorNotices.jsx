import { useState } from "react";
import { CircleAlert, Copy, History, RotateCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import { formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";

/**
 * A write that didn't go through, or a chapter that can't be sent as it is (docs/design/web-design-system.md §11.12,
 * the inline error banner): what didn't happen, why (the API's Arabic words, or the rule), and that her text is still
 * here. It sits under the sticky toolbar, so it stays in view however far down she writes, until the next write
 * succeeds or she hides it. One line, so that with a phone's keyboard up the text keeps the screen: a press on the line
 * shows all of it (and again folds it). «إعادة المحاولة» where trying again can help (no connection, the server's
 * failure).
 */
export const ProblemBanner = ({ problem, onRetry, onDismiss }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(problem);
  if (shown !== problem) {
    // Another problem: folded again.
    setShown(problem);
    setOpen(false);
  }
  if (!problem) return null;
  return (
    <div role="alert" className="flex items-start gap-1 rounded-input bg-error-container ps-3 text-body-md text-on-error-container">
      <Icon icon={CircleAlert} size={20} className="mt-3 shrink-0" />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-h-12 min-w-0 flex-1 rounded-input px-1 py-3 text-start outline-offset-[-2px]"
      >
        <span className={cx("block", !open && "truncate")}>
          <span className="font-bold">{problem.title}:</span> {problem.message} {t("studio.editor.textKept")}
        </span>
      </button>
      {problem.retry && (
        <span className="shrink-0 py-1">
          <IconButton icon={RotateCw} size="compact" label={t("ui.retry")} onClick={onRetry} />
        </span>
      )}
      <span className="shrink-0 py-1 pe-1">
        <IconButton icon={X} size="compact" label={t("studio.editor.dismiss")} onClick={onDismiss} />
      </span>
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
