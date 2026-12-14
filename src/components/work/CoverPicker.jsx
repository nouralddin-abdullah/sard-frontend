import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Crop, ImagePlus, Trash2, Undo2 } from "lucide-react";
import Button from "../../ui/Button";
import FieldMessage from "../../ui/FieldMessage";
import Icon from "../../ui/Icon";
import Pill from "../../ui/Pill";
import NovelCover from "../../ui/novel/NovelCover";
import { cx } from "../../utils/cx";
import { COVER_IMAGE_ACCEPT, getCoverImageError } from "../../utils/cover-image";
import CoverCropModal from "./CoverCropModal";

/**
 * The cover of the create and edit forms: pick (or drop) an image, frame it in the crop sheet, and see it as the 2:3
 * cover it will be. `value` is `{ file, previewUrl, source }` once a cover is chosen (`file` is the JPEG to upload,
 * `source` the picked image, kept so the crop can be adjusted again), or null; its preview URL belongs to the page that
 * holds `value` (useCoverState), so a switch of tabs doesn't break it. With `currentUrl` the saved cover shows
 * until a new one is chosen, marked «غلاف جديد» once it is; «تراجع» goes back to the saved one. A picked file the site
 * can't use (its type, its size) says why under the cover, as `error` (the form's own message, or the API's) does.
 * `id` names the button that picks, so the form can focus it when the cover is missing.
 */
const CoverPicker = ({ id, value, onChange, title = "", currentUrl = null, disabled = false, error }) => {
  const { t } = useTranslation();
  const autoId = useId();
  const pickId = id ?? autoId;
  const messageId = `${pickId}-message`;
  const inputRef = useRef(null);
  const [cropSource, setCropSource] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState(null);
  // After the crop sheet closes, focus goes to the button that picks (the drop zone may have become the cover, and
  // «تغيير الغلاف» took its place), once React has drawn it.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current || cropSource) return;
    refocus.current = false;
    document.getElementById(pickId)?.focus();
  }, [cropSource, value, pickId]);

  const pick = (file) => {
    if (!file || disabled) return;
    const problem = getCoverImageError(file);
    if (problem) {
      setFileError(t(problem));
      return;
    }
    setFileError(null);
    setCropSource(file);
  };

  const openPicker = () => {
    if (!inputRef.current || disabled) return;
    inputRef.current.value = "";
    inputRef.current.click();
  };

  const onDrag = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled) setDragActive(event.type === "dragenter" || event.type === "dragover");
  };

  const onDrop = (event) => {
    onDrag(event);
    setDragActive(false);
    pick(event.dataTransfer?.files?.[0]);
  };

  const dropHandlers = { onDragEnter: onDrag, onDragOver: onDrag, onDragLeave: onDrag, onDrop };
  const shown = value?.previewUrl ?? currentUrl;
  const message = fileError ?? error;

  return (
    <div className="flex flex-col items-center gap-3 lg:items-stretch">
      <input
        ref={inputRef}
        type="file"
        accept={COVER_IMAGE_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => pick(event.target.files?.[0])}
      />

      <div className="relative w-36 sm:w-40 lg:w-full" {...dropHandlers}>
        {shown ? (
          <>
            <NovelCover src={shown} title={title} sizes="(min-width:1024px) 240px, 160px" className="w-full" />
            {value && (
              <Pill className="absolute start-2 top-2">
                {t("studio.form.coverNew")}
              </Pill>
            )}
            {dragActive && (
              <span aria-hidden="true" className="absolute inset-0 rounded-cover bg-on-surface/12 outline-2 outline-dashed outline-accent" />
            )}
          </>
        ) : (
          <button
            id={pickId}
            type="button"
            onClick={openPicker}
            disabled={disabled}
            aria-describedby={messageId}
            aria-invalid={message ? "true" : undefined}
            className={cx(
              "relative flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-cover border-2 border-dashed p-3 text-center state-layer",
              message ? "border-error" : dragActive ? "border-accent" : "border-outline",
              disabled ? "text-on-surface/38" : "bg-surface-container-high text-on-surface"
            )}
          >
            <Icon icon={ImagePlus} size={28} className="text-on-surface-variant" />
            <span className="text-label-lg">{t("cover.upload.title")}</span>
            <span className="text-body-sm text-on-surface-variant">{t("studio.form.coverDrop")}</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-x-1 gap-y-2 lg:justify-start">
        {shown && (
          <Button
            id={pickId}
            variant="tonal"
            size="compact"
            icon={ImagePlus}
            onClick={openPicker}
            disabled={disabled}
            aria-describedby={messageId}
            aria-invalid={message ? "true" : undefined}
          >
            {currentUrl || value ? t("studio.form.coverChange") : t("cover.upload.title")}
          </Button>
        )}
        {value?.source && (
          <Button variant="text" size="compact" icon={Crop} onClick={() => setCropSource(value.source)} disabled={disabled}>
            {t("cover.upload.adjust")}
          </Button>
        )}
        {value && (
          <Button
            variant="text"
            size="compact"
            icon={currentUrl ? Undo2 : Trash2}
            mirror={Boolean(currentUrl)}
            onClick={() => {
              setFileError(null);
              onChange(null);
            }}
            disabled={disabled}
          >
            {currentUrl ? t("studio.form.coverUndo") : t("cover.upload.remove")}
          </Button>
        )}
      </div>

      <FieldMessage
        id={messageId}
        error={message}
        helper={t("studio.form.coverRule")}
      />

      {cropSource && (
        <CoverCropModal
          isOpen
          file={cropSource}
          title={title}
          onCancel={() => {
            refocus.current = true;
            setCropSource(null);
          }}
          onConfirm={(result) => {
            refocus.current = true;
            onChange({ ...result, source: cropSource });
            setCropSource(null);
          }}
        />
      )}
    </div>
  );
};

export default CoverPicker;
