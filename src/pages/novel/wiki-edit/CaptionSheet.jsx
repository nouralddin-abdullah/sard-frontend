import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Sheet from "../../../ui/Sheet";
import TextArea from "../../../ui/TextArea";
import { LIMITS } from "./entry-edit.js";

/**
 * A gallery picture's caption (docs/design/page-inventory.md Phase 5C): the picture, and its caption (500 at most;
 * emptied, it is removed: the API takes "" here). `image` is { id, src, caption, index }; `onSave(caption)` is the
 * page's write, which rejects with the words to show (the sheet keeps what she typed).
 */
const CaptionSheet = ({ open, onClose, image, onSave, saving = false, blocked = false, onDirtyChange }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [caption, setCaption] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const [opened, setOpened] = useState(Boolean(open));
  if (open && !opened) setOpened(true);

  useEffect(() => {
    if (!open || !image) return;
    setCaption(image.caption ?? "");
    setSubmitError(null);
    // Only on opening: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const changed = Boolean(image) && caption.trim() !== (image.caption ?? "").trim();
  useEffect(() => {
    onDirtyChange?.(open && changed);
  }, [open, changed, onDirtyChange]);

  if (!opened || !image) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!changed) {
      onClose();
      return;
    }
    setSubmitError(null);
    try {
      await onSave(caption.trim());
    } catch (error) {
      setSubmitError(error?.userMessage ?? t("wikiEditor.saveFailed"));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("wikiEditor.gallery.captionSheet.title", { index: image.index })}
      closeOnBackdrop={!changed && !saving}
      dismissible={!saving}
      initialFocus="textarea"
      footer={
        <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
          {t("wikiEditor.gallery.captionSheet.save")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        <img
          src={image.src}
          alt=""
          className="max-h-[40dvh] w-full rounded-input bg-surface-container object-contain image-frame"
        />
        <TextArea
          label={t("wikiEditor.gallery.captionSheet.caption")}
          value={caption}
          maxLength={LIMITS.caption}
          showCount
          rows={3}
          helper={t("wikiEditor.gallery.captionSheet.helper")}
          onChange={(event) => setCaption(event.target.value)}
        />
        {submitError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {submitError}
          </p>
        )}
      </form>
    </Sheet>
  );
};

export default CaptionSheet;
