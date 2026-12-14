import { useCallback, useState } from "react";
import { BookMarked } from "lucide-react";
import { cx } from "../../../utils/cx";
import Icon from "../../../ui/Icon";

/**
 * A wiki entry's picture: 3:4, radius 14, the 6% image frame, on a quiet tone; the wiki icon instead without one or
 * when it fails to load (also one that failed before React saw it, from the cache). Lazy unless `priority` (the
 * entry page's own picture: eager, high priority). `alt` is "" where the name is written next to it. `children` go on
 * top (a card's hover layer).
 */
const EntryPicture = ({ src, alt = "", priority = false, width = 150, height = 200, iconSize = 28, className, children }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const shown = Boolean(src) && failedSrc !== src;
  const checkLoaded = useCallback(
    (image) => {
      if (image?.complete && image.naturalWidth === 0 && image.currentSrc) setFailedSrc(src);
    },
    [src]
  );
  return (
    <span
      className={cx(
        "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame",
        className
      )}
    >
      {shown ? (
        <img
          ref={checkLoaded}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <Icon icon={BookMarked} size={iconSize} className="text-outline" />
      )}
      {children}
    </span>
  );
};

export default EntryPicture;
