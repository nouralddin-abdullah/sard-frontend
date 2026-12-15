import { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import Sheet from "../../../ui/Sheet";

/**
 * Larger: one picture of the gallery in the Sheet (a bottom sheet on a phone, a 720 dialog from 768), its caption under
 * it, and «السابقة» / «التالية» when there are several (they wrap around, as before the redesign). The arrow keys move
 * too, the way the row reads (in RTL the left arrow goes to the next picture); Escape, × and the backdrop close it, and
 * focus goes back to the picture that opened it (Sheet). A picture that can't load shows as an empty frame with the
 * broken-picture icon (its alt text is still read).
 */
const GalleryViewer = ({ images, index, onMove, onClose, name }) => {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(() => new Set());
  const open = index !== null;
  const [shown, setShown] = useState(index ?? 0);
  if (open && index !== shown) setShown(index);
  const count = images.length;
  const image = images[Math.min(shown, count - 1)];
  const position = { index: shown + 1, count };
  const captionId = useId();

  useEffect(() => {
    if (!open || count < 2) return undefined;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const rtl = getComputedStyle(document.documentElement).direction === "rtl";
      const step = (event.key === "ArrowLeft") === rtl ? 1 : -1;
      event.preventDefault();
      onMove((index + step + count) % count);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, index, count, onMove]);

  if (!image) return null;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      title={t("wiki.entry.viewer", position)}
      describedBy={image.caption ? captionId : undefined}
      footer={
        count > 1 ? (
          <div className="flex flex-1 items-center justify-between gap-2">
            <Button variant="tonal" size="compact" icon={ChevronLeft} mirror onClick={() => onMove((shown - 1 + count) % count)}>
              {t("wiki.entry.previous")}
            </Button>
            <Button variant="tonal" size="compact" trailingIcon={ChevronRight} mirror onClick={() => onMove((shown + 1) % count)}>
              {t("wiki.entry.next")}
            </Button>
          </div>
        ) : undefined
      }
    >
      <figure className="flex flex-col gap-3">
        {broken.has(image.src) ? (
          <span
            role="img"
            aria-label={image.caption || t("wiki.entry.image", { name, index: shown + 1 })}
            className="flex aspect-[4/3] w-full items-center justify-center rounded-input bg-surface-container text-on-surface-variant"
          >
            <Icon icon={ImageOff} size={28} />
          </span>
        ) : (
          <img
            key={image.src}
            src={image.src}
            alt={image.caption || t("wiki.entry.image", { name, index: shown + 1 })}
            decoding="async"
            onError={() => setBroken((current) => new Set(current).add(image.src))}
            className="max-h-[60dvh] w-full rounded-input bg-surface-container object-contain"
          />
        )}
        {image.caption && (
          <figcaption id={captionId} className="break-words text-body-md text-on-surface-variant">
            {image.caption}
          </figcaption>
        )}
      </figure>
      <p aria-live="polite" className="sr-only">
        {t("wiki.entry.viewer", position)}
        {image.caption ? `: ${image.caption}` : ""}
      </p>
    </Sheet>
  );
};

/**
 * «معرض الصور»: the pictures as a grid (2 columns, 3 from sm), each a button that opens it larger (GalleryViewer), with
 * its caption under it. The viewer renders from its first opening on, so it can close with its animation.
 */
const EntryGallery = ({ images, name }) => {
  const { t } = useTranslation();
  const [index, setIndex] = useState(null);
  const [opened, setOpened] = useState(false);
  const captionBase = useId();
  const open = (at) => {
    setOpened(true);
    setIndex(at);
  };
  return (
    <>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
        {images.map((image, at) => (
          <li key={image.id}>
            <figure className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => open(at)}
                aria-label={t("wiki.entry.openImage", { index: at + 1, count: images.length })}
                aria-describedby={image.caption ? `${captionBase}-${at}` : undefined}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-input bg-surface-container-highest image-frame"
              >
                <img
                  src={image.src}
                  alt=""
                  width={240}
                  height={180}
                  loading="lazy"
                  decoding="async"
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                  className="absolute inset-0 size-full object-cover"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
                />
              </button>
              {image.caption && (
                <figcaption id={`${captionBase}-${at}`} className="line-clamp-2 break-words text-body-sm text-on-surface-variant">
                  {image.caption}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
      {opened && <GalleryViewer images={images} index={index} onMove={setIndex} onClose={() => setIndex(null)} name={name} />}
    </>
  );
};

export default EntryGallery;
