import { useCallback, useEffect, useRef, useState } from "react";
import Cropper from "react-easy-crop";
import { useTranslation } from "react-i18next";
import { CircleAlert, Crop, Info, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import SegmentedControl from "../../ui/SegmentedControl";
import Sheet from "../../ui/Sheet";
import Spinner from "../../ui/Spinner";
import NovelCover from "../../ui/novel/NovelCover";
import { COVER_ASPECT, COVER_MIN_WIDTH, COVER_RECOMMENDED_WIDTH } from "../../utils/cover-image";
import { canvasToFile, fitWidth, isTooSmallForCover, loadImage, renderCrop, renderFit } from "../../utils/cover-render";

const PREVIEW_WIDTH = 360;

/**
 * The crop step for a picked cover image, as a sheet (a bottom sheet on phones, a 720 dialog from 768): the author
 * frames the 2:3 cover (or keeps the whole image on a blurred backdrop) and sees it on the novel page and in a list
 * before it is used. `onConfirm` gets the JPEG to upload. A backdrop click doesn't close it (the framing would be
 * lost); Escape, × and «إلغاء» do, except while the cover is being made.
 */
const CoverCropModal = ({ file, isOpen, title = "", onCancel, onConfirm }) => {
  const { t } = useTranslation();
  const [image, setImage] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [mode, setMode] = useState("crop");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const making = useRef(false);
  const previewTimer = useRef(null);

  // Created and revoked by the same effect, so a remount (StrictMode, fast refresh) never leaves a revoked URL.
  const [objectUrl, setObjectUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // A new file starts from a clean state.
  useEffect(() => {
    setImage(null);
    setLoadError(false);
    setMode("crop");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    if (!objectUrl) return undefined;
    let cancelled = false;
    loadImage(objectUrl)
      .then((img) => !cancelled && setImage(img))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [objectUrl]);

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const w = image?.naturalWidth ?? 0;
  const h = image?.naturalHeight ?? 0;
  // Too small even for the whole image, or too small to cut a 2:3 crop from (then "keep whole image" may still work).
  const fitImpossible = !!image && fitWidth(w, h) < COVER_MIN_WIDTH;
  const cropImpossible = !!image && isTooSmallForCover(w, h);
  const cropTooSmall = mode === "crop" && !cropImpossible && !!area && area.width < COVER_MIN_WIDTH;
  const blocked = !image || fitImpossible || (mode === "crop" && (cropImpossible || cropTooSmall));
  // Source pixels across the cover: what decides how sharp it can be.
  const chosenWidth = !image ? 0 : mode === "crop" ? Math.round(area?.width ?? 0) : fitWidth(w, h);
  const lowResolution = !blocked && chosenWidth > 0 && chosenWidth < COVER_RECOMMENDED_WIDTH;
  const problem = fitImpossible
    ? t("cover.errors.tooSmall")
    : mode === "crop" && cropImpossible
      ? t("cover.crop.useFit")
      : cropTooSmall
        ? t("cover.crop.zoomedTooFar")
        : null;

  // An image too small to crop but fine whole opens in "keep whole image".
  useEffect(() => {
    if (image && isTooSmallForCover(image.naturalWidth, image.naturalHeight)) setMode("fit");
  }, [image]);

  // Small live preview of the exact result, redrawn shortly after the author stops moving the crop.
  useEffect(() => {
    if (!image || fitImpossible || (mode === "crop" && (!area || cropImpossible))) return undefined;
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => {
      const canvas = mode === "crop" ? renderCrop(image, area, PREVIEW_WIDTH) : renderFit(image, PREVIEW_WIDTH);
      canvas.toBlob((blob) => blob && setPreviewUrl(URL.createObjectURL(blob)), "image/jpeg", 0.85);
    }, 120);
    return () => clearTimeout(previewTimer.current);
  }, [image, area, mode, fitImpossible, cropImpossible]);

  const onCropComplete = useCallback((_, pixels) => setArea(pixels), []);

  const confirm = async () => {
    // One press makes one cover (a double click would make two).
    if (blocked || making.current) return;
    making.current = true;
    setBusy(true);
    try {
      const canvas = mode === "crop" ? renderCrop(image, area) : renderFit(image);
      const cover = await canvasToFile(canvas);
      onConfirm({ file: cover, previewUrl: URL.createObjectURL(cover), width: canvas.width, height: canvas.height });
    } catch {
      setLoadError(true);
    } finally {
      making.current = false;
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={isOpen}
      onClose={onCancel}
      title={t("cover.crop.title")}
      size="lg"
      closeOnBackdrop={false}
      dismissible={!busy}
      initialFocus="[data-crop-mode] [aria-checked='true']"
      footer={
        <>
          <Button variant="text" onClick={busy ? undefined : onCancel} aria-disabled={busy || undefined}>
            {t("cover.crop.cancel")}
          </Button>
          <Button onClick={confirm} loading={busy} disabled={blocked || loadError}>
            {t("cover.crop.confirm")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-body-md text-on-surface-variant">{t("cover.crop.subtitle")}</p>

        {loadError ? (
          <p role="alert" className="flex items-start gap-2 rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            <Icon icon={CircleAlert} size={20} className="mt-0.5" />
            {t("cover.errors.unreadable")}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_12rem]">
            <div className="flex min-w-0 flex-col gap-3">
              <div data-crop-mode="">
                <SegmentedControl
                  label={t("cover.crop.modeLabel")}
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "crop", label: t("cover.crop.modeCrop"), icon: Crop },
                    { value: "fit", label: t("cover.crop.modeFit"), icon: Maximize },
                  ]}
                />
              </div>

              <div className="relative h-[42dvh] max-h-110 min-h-60 overflow-hidden rounded-card bg-surface-container-lowest md:h-[48dvh]">
                {!image && (
                  <div className="absolute inset-0 flex items-center justify-center text-on-surface-variant">
                    <Spinner label={t("cover.crop.loading")} />
                  </div>
                )}
                {image && mode === "crop" && !cropImpossible && (
                  <Cropper
                    image={objectUrl}
                    crop={crop}
                    zoom={zoom}
                    aspect={COVER_ASPECT}
                    minZoom={1}
                    maxZoom={5}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={onCropComplete}
                    objectFit="contain"
                    showGrid
                    mediaProps={{ alt: "" }}
                  />
                )}
                {image && mode === "fit" && previewUrl && (
                  <div className="absolute inset-0 flex items-center justify-center p-4">
                    <img src={previewUrl} alt="" className="h-full w-auto rounded-cover object-contain" />
                  </div>
                )}
              </div>

              {mode === "crop" && image && !cropImpossible && (
                <label className="flex min-h-12 items-center gap-3 text-on-surface-variant">
                  <Icon icon={ZoomOut} size={20} />
                  <span className="sr-only">{t("cover.crop.zoom")}</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={0.01}
                    value={zoom}
                    onChange={(event) => setZoom(Number(event.target.value))}
                    className="h-12 w-full accent-accent"
                  />
                  <Icon icon={ZoomIn} size={20} />
                </label>
              )}
              <p className="text-body-sm text-on-surface-variant">
                {mode === "crop" ? t("cover.crop.hintCrop") : t("cover.crop.hintFit")}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-label-md text-on-surface-variant">{t("cover.crop.previewTitle")}</p>
              <div className="flex items-end gap-3 md:flex-col md:items-stretch">
                <div className="flex-1 rounded-card bg-surface-container p-3">
                  <p className="mb-2 text-body-sm text-on-surface-variant">{t("cover.crop.previewPage")}</p>
                  <NovelCover src={previewUrl} title={title} className="mx-auto w-24 md:w-28" sizes="112px" />
                </div>
                <div className="flex-1 rounded-card bg-surface-container p-3">
                  <p className="mb-2 text-body-sm text-on-surface-variant">{t("cover.crop.previewCard")}</p>
                  <div className="flex items-center gap-2">
                    <NovelCover src={previewUrl} title={title} className="w-12 shrink-0" sizes="48px" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <p dir="auto" className="truncate text-title-sm text-on-surface">
                        {title || t("cover.crop.previewUntitled")}
                      </p>
                      <span aria-hidden="true" className="h-1.5 w-3/4 rounded-full bg-surface-container-highest" />
                      <span aria-hidden="true" className="h-1.5 w-1/2 rounded-full bg-surface-container-highest" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {problem && (
          <p role="alert" className="flex items-start gap-2 rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            <Icon icon={CircleAlert} size={20} className="mt-0.5" />
            {problem}
          </p>
        )}
        {lowResolution && (
          <p className="flex items-start gap-2 rounded-input bg-surface-container p-3 text-body-md text-on-surface">
            <Icon icon={Info} size={20} className="mt-0.5 text-on-surface-variant" />
            {t("cover.crop.lowResolution", { width: chosenWidth })}
          </p>
        )}
      </div>
    </Sheet>
  );
};

export default CoverCropModal;
