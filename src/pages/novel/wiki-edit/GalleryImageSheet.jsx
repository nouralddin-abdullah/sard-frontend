import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import Sheet from "../../../ui/Sheet";
import TextArea from "../../../ui/TextArea";
import { LIMITS, PICTURE_ACCEPT, apiLength, pictureProblem } from "./entry-edit.js";

/**
 * A picture for the entry's gallery (docs/design/page-inventory.md Phase 5C): the file (JPEG, PNG or WebP of 5 MB at
 * most, checked here before anything is sent), its preview, and an optional caption (500 at most, a line break
 * counting as two: it is posted as a form, apiLength). The sheet empties
 * itself when a new `session` starts (useSheetDraft), so a reopening keeps the picture and the caption she chose.
 * `onUpload({ file, caption })` is the page's write; it rejects with the words to show, and the sheet keeps both.
 */
const GalleryImageSheet = ({ open, session, onClose, onUpload, saving = false, blocked = false, onDirtyChange, onDone }) => {
  const { t } = useTranslation();
  const formId = useId();
  const pictureLabelId = useId();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [caption, setCaption] = useState("");
  const [fileError, setFileError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const input = useRef(null);
  const chooser = useRef(null);
  const captionField = useRef(null);
  const [opened, setOpened] = useState(Boolean(open));
  if (open && !opened) setOpened(true);

  // A new session: empty.
  useEffect(() => {
    setFile(null);
    setCaption("");
    setFileError(null);
    setSubmitError(null);
  }, [session]);

  // The preview lives as long as the file.
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const dirty = Boolean(file || caption.trim());
  const tooLong = apiLength(caption) > LIMITS.caption;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  if (!opened) return null;

  const pick = (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    const problem = pictureProblem(chosen);
    if (problem) {
      setFileError(t(problem === "type" ? "wiki.entrySheet.pictureType" : "wiki.entrySheet.pictureTooLarge"));
      return;
    }
    setFileError(null);
    setFile(chosen);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) {
      setFileError(t("wikiEditor.gallery.sheet.pictureRequired"));
      chooser.current?.focus();
      return;
    }
    if (tooLong) {
      captionField.current?.focus();
      return;
    }
    setSubmitError(null);
    try {
      const done = await onUpload({ file, caption: caption.trim() });
      if (done === undefined) return;
      setFile(null);
      setCaption("");
      onDone?.();
    } catch (error) {
      setSubmitError(error?.userMessage ?? t("wikiEditor.saveFailed"));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("wikiEditor.gallery.sheet.title")}
      closeOnBackdrop={!dirty && !saving}
      dismissible={!saving}
      initialFocus="[data-choose-picture]"
      footer={
        <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
          {t("wikiEditor.gallery.sheet.upload")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        <div className="flex flex-col gap-3">
          <span id={pictureLabelId} className="text-title-sm text-on-surface">
            {t("wikiEditor.gallery.sheet.picture")}
          </span>
          <span className="relative isolate flex aspect-[4/3] w-full max-w-80 items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame">
            {preview ? (
              <img src={preview} alt={t("wikiEditor.gallery.sheet.preview")} className="absolute inset-0 size-full object-contain" />
            ) : (
              <Icon icon={ImagePlus} size={28} className="text-on-surface-variant" />
            )}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              ref={chooser}
              variant="tonal"
              size="compact"
              icon={ImagePlus}
              data-choose-picture=""
              aria-describedby={pictureLabelId}
              disabled={saving}
              onClick={() => input.current?.click()}
            >
              {file ? t("wikiEditor.gallery.sheet.change") : t("wikiEditor.gallery.sheet.choose")}
            </Button>
            <span className="text-body-sm text-on-surface-variant">{t("wikiEditor.pictureRules")}</span>
          </div>
          {fileError && (
            <span role="alert" className="flex items-start gap-1 text-body-sm text-error">
              <Icon icon={CircleAlert} size={16} className="mt-0.5" />
              {fileError}
            </span>
          )}
          <input
            ref={input}
            type="file"
            accept={PICTURE_ACCEPT}
            onChange={pick}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
          />
        </div>
        <TextArea
          ref={captionField}
          label={t("wikiEditor.gallery.sheet.caption")}
          value={caption}
          maxLength={LIMITS.caption}
          measure={apiLength}
          error={tooLong ? t("wikiEditor.details.problems.tooLong", { max: LIMITS.caption }) : null}
          showCount
          rows={3}
          readOnly={saving}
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

export default GalleryImageSheet;
