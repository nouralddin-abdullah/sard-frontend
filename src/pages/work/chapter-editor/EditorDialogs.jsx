import { useId } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Sheet from "../../../ui/Sheet";
import { formatNumber } from "../../../ui/format";

// The paragraphs listed by name in the comments warning; the rest are counted.
const LISTED = 3;

/**
 * A save that would delete readers' comments asks first (the dry run, backend #75): how many go, why (a paragraph keeps
 * its comments while its words stay as they are), and the paragraphs they are on, by their first words. «عُد إلى
 * التحرير» changes nothing; «احفظ واحذف التعليقات» saves (destructive).
 */
export const CommentLossDialog = ({ risk, busy, onClose, onConfirm, returnFocusTo }) => {
  const { t } = useTranslation();
  const count = risk?.count ?? 0;
  const paragraphs = risk?.paragraphs ?? [];
  const more = Math.max(0, paragraphs.length - LISTED);
  return (
    <ConfirmDialog
      open={Boolean(risk)}
      onClose={onClose}
      onConfirm={onConfirm}
      destructive
      loading={busy}
      returnFocusTo={returnFocusTo}
      title={t("studio.editor.commentsTitle", { count, formatted: formatNumber(count) })}
      message={t("studio.editor.commentsMessage")}
      cancelLabel={t("studio.editor.commentsBack")}
      confirmLabel={t("studio.editor.commentsConfirm")}
    >
      {paragraphs.length > 0 && (
        <div className="mt-3 rounded-input bg-surface-container p-3">
          <p className="text-label-md text-on-surface-variant">{t("studio.editor.commentsParagraphs")}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {paragraphs.slice(0, LISTED).map((paragraph) => (
              <li key={paragraph.id} className="flex flex-col text-body-md">
                <span dir="auto" className="line-clamp-2 font-reading text-on-surface">
                  «{paragraph.excerpt}»
                </span>
                <span className="text-body-sm text-on-surface-variant">
                  {t("studio.chapters.comments", { count: paragraph.comments, formatted: formatNumber(paragraph.comments) })}
                </span>
              </li>
            ))}
          </ul>
          {more > 0 && (
            <p className="mt-2 text-body-sm text-on-surface-variant">
              {t("studio.editor.commentsMore", { count: more, formatted: formatNumber(more) })}
            </p>
          )}
        </div>
      )}
    </ConfirmDialog>
  );
};

/**
 * A save refused because the chapter was saved elsewhere since it was opened here (409 ChapterChanged, backend #75):
 * nothing was saved, and nothing is lost. «حمّل آخر نسخة» loads the saved chapter and keeps her copy aside on the page
 * (restore it, copy it); «انسخ نصي» copies her text first; «إلغاء» leaves everything as it is (her next save meets the
 * same refusal). Always a centered alert dialog.
 */
export const ConflictDialog = ({ open, loading, onClose, onLoad, onCopy, returnFocusTo }) => {
  const { t } = useTranslation();
  const messageId = useId();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("studio.editor.conflictTitle")}
      size="sm"
      centered
      closeOnBackdrop={false}
      dismissible={!loading}
      showClose={false}
      role="alertdialog"
      describedBy={messageId}
      initialFocus="[data-conflict-load]"
      returnFocusTo={returnFocusTo}
      footer={
        <>
          <Button variant="text" onClick={loading ? undefined : onClose} aria-disabled={loading || undefined}>
            {t("ui.cancel")}
          </Button>
          <Button variant="tonal" onClick={onCopy}>
            {t("studio.editor.conflictCopy")}
          </Button>
          <Button data-conflict-load="" loading={loading} onClick={onLoad}>
            {t("studio.editor.conflictLoad")}
          </Button>
        </>
      }
    >
      <div id={messageId} className="flex flex-col gap-2 text-body-md text-on-surface-variant">
        <p>{t("studio.editor.conflictMessage")}</p>
        <p>{t("studio.editor.conflictHelp")}</p>
      </div>
    </Sheet>
  );
};
