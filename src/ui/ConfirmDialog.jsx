import { useId } from "react";
import { useTranslation } from "react-i18next";
import Button from "./Button";
import Sheet from "./Sheet";

/**
 * A confirmation (docs/design/web-design-system.md §11.9): always a small centered dialog, at every width. A title, one
 * sentence about the consequence, «إلغاء» and the confirm button: primary, or destructive-filled for «حذف», «حظر».
 * The backdrop doesn't close it; Escape and «إلغاء» do. Focus starts on «إلغاء», the choice that changes nothing.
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
}) => {
  const { t } = useTranslation();
  const messageId = useId();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      centered
      closeOnBackdrop={false}
      showClose={false}
      role="alertdialog"
      describedBy={message ? messageId : undefined}
      initialFocus="[data-confirm-cancel]"
      footer={
        <>
          <Button variant="text" data-confirm-cancel="" disabled={loading} onClick={onClose}>
            {cancelLabel ?? t("ui.cancel")}
          </Button>
          <Button variant={destructive ? "destructive-filled" : "primary"} loading={loading} onClick={onConfirm}>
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
    </Sheet>
  );
};

export default ConfirmDialog;
