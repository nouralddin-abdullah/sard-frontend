import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import { coverSources } from "../../utils/cover-image";
import { novelCoverAlt } from "../../utils/novel-word";
import LogoMark from "../brand/LogoMark";

/**
 * A novel cover, the same way everywhere (docs/design/web-design-system.md §11.8): a fixed 2:3 frame (no layout shift,
 * nothing stretched), radius 6 (`rounded="rounded-cover-sm"` below 48 wide), the 6% image frame, the right file for
 * the slot (srcset + `sizes`), lazy unless it is the page's main image (`priority`: eager and fetchpriority high) or
 * `loading="eager"` (on the first screen, at the normal priority), a skeleton while it loads, and the
 * logo mark on surface-container-highest when there is no cover or it fails to load (a standard cover served from the
 * site's /cdn/covers/ route first tries the bucket's own URL: coverSources' `fallback`).
 *
 * Size the frame with `className` (a width such as "w-28"; the height follows from 2:3), or `fill` its box. The alt
 * text is «غلاف رواية {title}» (novelCoverAlt); pass alt="" when the title is written next to the cover (tiles, rows).
 */
const NovelCover = ({
  src,
  title = "",
  sizes = "160px",
  priority = false,
  loading = "lazy",
  fill = false,
  className = "",
  rounded = "rounded-cover",
  imgClassName = "",
  alt,
  children,
}) => {
  const { t } = useTranslation();
  const sources = coverSources(src);
  const label = alt ?? (title ? novelCoverAlt(title) : t("cover.altUntitled"));

  return (
    <div
      className={cx(
        "relative isolate overflow-hidden bg-surface-container-highest image-frame",
        fill ? "size-full" : "aspect-[2/3]",
        rounded,
        className
      )}
    >
      {sources ? (
        // Keyed by URL so a new cover starts from a clean loading/error state (carousels reuse the element).
        <CoverImage
          key={sources.src}
          sources={sources}
          sizes={sizes}
          priority={priority}
          loading={loading}
          alt={label}
          imgClassName={imgClassName}
        />
      ) : (
        <CoverPlaceholder label={label} />
      )}
      {children}
    </div>
  );
};

const CoverImage = ({ sources, sizes, priority, loading, alt, imgClassName }) => {
  const [status, setStatus] = useState("loading");
  // 0: the cover's address; 1: its fallback (the bucket's own URL, when the site's copy failed: cover-image.js).
  const [attempt, setAttempt] = useState(0);
  const imgRef = useRef(null);
  const current = attempt > 0 && sources.fallback ? sources.fallback : sources;
  const canFallBack = attempt === 0 && Boolean(sources.fallback);

  // An image served from cache can finish (or fail) before React attaches onLoad.
  useEffect(() => {
    const img = imgRef.current;
    if (!img?.complete) return;
    if (img.naturalWidth > 0) setStatus("loaded");
    else if (canFallBack) setAttempt(1);
    else setStatus("failed");
  }, [canFallBack]);

  if (status === "failed") return <CoverPlaceholder label={alt} />;

  return (
    <>
      {status === "loading" && <span aria-hidden="true" className="absolute inset-0 skeleton" />}
      <img
        key={attempt}
        ref={imgRef}
        src={current.src}
        srcSet={current.srcSet}
        sizes={current.srcSet ? sizes : undefined}
        width={320}
        height={480}
        alt={alt}
        loading={priority ? "eager" : loading}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        draggable={false}
        onLoad={() => setStatus("loaded")}
        onError={() => (canFallBack ? setAttempt(1) : setStatus("failed"))}
        className={cx(
          "absolute inset-0 h-full w-full object-cover transition-opacity duration-150 ease-out-cubic",
          status === "loaded" ? "opacity-100" : "opacity-0",
          imgClassName
        )}
      />
    </>
  );
};

/** Shown for a novel without a cover, or while a broken cover link is waiting to be fixed: the logo mark, 40% wide. */
export const CoverPlaceholder = ({ label }) => (
  <div
    role={label ? "img" : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : "true"}
    className="absolute inset-0 flex items-center justify-center bg-surface-container-highest"
  >
    <LogoMark className="h-auto w-2/5 text-outline" />
  </div>
);

export default NovelCover;
