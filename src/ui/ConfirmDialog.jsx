import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import Button from "./Button";
import Sheet from "./Sheet";

/**
 * A confirmation (docs/design/web-design-system.md §11.9): always a small centered dialog, at every width. A title, one
 * sentence about the consequence, «إلغاء» and the confirm button: primary, or destructive-filled for «حذف», «حظر».
 * The backdrop doesn't close it; Escape and «إلغاء» do. Focus starts on «إلغاء», the choice that changes nothing.
 * While `loading` (the action is running) nothing closes it: Escape is ignored and «إلغاء» stays focusable but inert
 * (aria-disabled), and focus is moved to it, so it never drops to the page when the confirm button turns disabled.
 * `returnFocusTo` is the Sheet's: where focus goes on close when the action took away what opened the dialog.
 * `children` come under the sentence: what the consequence touches, when it is worth listing (the chapter editor's
 * paragraphs whose comments a save deletes), or what a strong confirmation asks her to type (deleting a novel): then
 * `confirmDisabled` holds the confirm button until it is typed, and `initialFocus` (a selector) starts focus there.
 *
 *   <ConfirmDialog open={open} onClose={close} onConfirm={remove} destructive
 *     title="حذف التعليق؟" message="سيُحذف التعليق وردوده نهائيًا." confirmLabel="حذف" />
 */
const ConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  confirmDisabled = false,
  initialFocus = "[data-confirm-cancel]",
  returnFocusTo,
  children,
}) => {
  const { t } = useTranslation();
  const messageId = useId();
  const cancel = useRef(null);

  useEffect(() => {
    if (open && loading) cancel.current?.focus();
  }, [open, loading]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      centered
      closeOnBackdrop={false}
      dismissible={!loading}
      showClose={false}
      role="alertdialog"
      describedBy={message ? messageId : undefined}
      initialFocus={initialFocus}
      returnFocusTo={returnFocusTo}
      footer={
        <>
          <Button
            ref={cancel}
            variant="text"
            data-confirm-cancel=""
            aria-disabled={loading || undefined}
            onClick={loading ? undefined : onClose}
          >
            {cancelLabel ?? t("ui.cancel")}
          </Button>
          <Button
            variant={destructive ? "destructive-filled" : "primary"}
            loading={loading}
            disabled={confirmDisabled && !loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message && (
        <p id={messageId} className="text-body-md text-on-surface-variant">
          {message}
        </p>
      )}
      {children}
    </Sheet>
  );
};

export default ConfirmDialog;
