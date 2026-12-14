import { useState } from "react";
import ConfirmDialog from "../../ui/ConfirmDialog";

/**
 * The old confirmation's props on the new ConfirmDialog (docs/design/page-inventory.md §2, Phase 1B: a thin wrapper
 * until its last user moves): a small centered dialog with the title, the message, `cancelText` and `confirmText`. Every
 * use confirms something destructive (delete, block, cancel a request), which is the default; a `confirmButtonClass`
 * without red makes it a primary button. While `isLoading` the confirm button shows a spinner (the label stays, so
 * `loadingText` is no longer shown) and nothing closes the dialog. Rendered from its first opening on.
 */
const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "تأكيد",
  cancelText = "إلغاء",
  confirmButtonClass,
  isLoading = false,
}) => {
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  if (!opened) return null;
  return (
    <ConfirmDialog
      open={Boolean(isOpen)}
      onClose={onClose}
      onConfirm={onConfirm}
      title={title}
      message={message}
      confirmLabel={confirmText}
      cancelLabel={cancelText}
      destructive={!confirmButtonClass || /\bred\b|red-/.test(confirmButtonClass)}
      loading={isLoading}
    />
  );
};

export default ConfirmModal;
