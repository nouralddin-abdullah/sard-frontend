import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Sheet from "../../../ui/Sheet";
import TextArea from "../../../ui/TextArea";
import { LIMITS } from "./entry-edit.js";

/**
 * A gallery picture's caption (docs/design/page-inventory.md Phase 5C): the picture, its caption (500 at most; emptied,
 * it is removed: the API takes "" here), and «السابقة» / «التالية» to the other pictures, as the old viewer had (the
 * page asks first when the caption holds unsaved text). `image` is { id, src, caption, index }; the sheet fills itself
 * when a new `session` starts (useSheetDraft), so a reopening keeps what she typed. `onSave(caption)` is the page's
 * write (one at a time); the caption is read-only while it runs, and a failure keeps it and says why.
 */
const CaptionSheet = ({ open, session, onClose, image, onSave, onMove, count = 1, saving = false, blocked = false, onDirtyChange, onDone }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [caption, setCaption] = useState("");
  const [base, setBase] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const field = useRef(null);
  const [opened, setOpened] = useState(Boolean(open));
  if (open && !opened) setOpened(true);

  // A new session: the picture's caption as it is.
  useEffect(() => {
    setCaption(image?.caption ?? "");
    setBase(image?.caption ?? "");
    setSubmitError(null);
    // Only when a session starts: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const changed = Boolean(image) && caption.trim() !== base.trim();
  useEffect(() => {
    onDirtyChange?.(changed);
  }, [changed, onDirtyChange]);

  if (!opened || !image) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!changed) {
      onDone?.();
      return;
    }
    setSubmitError(null);
    const sent = caption.trim();
    try {
      const done = await onSave(sent);
      if (done === undefined) return;
      setBase(sent);
      onDone?.();
    } catch (error) {
      setSubmitError(error?.userMessage ?? t("wikiEditor.saveFailed"));
      field.current?.focus();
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
        <>
          {count > 1 && (
            <div className="flex flex-1 items-center gap-2">
              <Button variant="tonal" size="compact" icon={ChevronLeft} mirror disabled={saving} onClick={() => onMove(-1)}>
                {t("wikiEditor.gallery.captionSheet.previous")}
              </Button>
              <Button variant="tonal" size="compact" trailingIcon={ChevronRight} mirror disabled={saving} onClick={() => onMove(1)}>
                {t("wikiEditor.gallery.captionSheet.next")}
              </Button>
            </div>
          )}
          <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
            {t("wikiEditor.gallery.captionSheet.save")}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        {image.src && (
          <img
            key={image.src}
            src={image.src}
            alt=""
            className="max-h-[40dvh] w-full rounded-input bg-surface-container object-contain image-frame"
          />
        )}
        <TextArea
          ref={field}
          label={t("wikiEditor.gallery.captionSheet.caption")}
          value={caption}
          maxLength={LIMITS.caption}
          showCount
          rows={3}
          readOnly={saving}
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
