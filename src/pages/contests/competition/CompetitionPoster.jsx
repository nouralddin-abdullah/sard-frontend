import { useEffect, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import Icon from "../../../ui/Icon";
import { cx } from "../../../utils/cx";

/** The art shown when a competition has no image, or its image fails (production's is an expired link): a trophy. */
const PosterArt = ({ label }) => (
  <span
    role={label ? "img" : undefined}
    aria-label={label || undefined}
    className="absolute inset-0 flex items-center justify-center bg-surface-container-highest"
  >
    <Icon icon={Trophy} size={48} className="text-outline" />
  </span>
);

/**
 * A competition's poster (its imageUrl, 2:3 like a cover), as the app's CompetitionBanner: the image in the 6% frame,
 * a skeleton while it loads, and neutral art with a trophy when there is none or it fails to load. Sized by
 * `className` (a width); the height follows from 2:3. `priority` for the page's main image.
 */
const CompetitionPoster = ({ src, alt, priority = false, className }) => {
  const [status, setStatus] = useState(src ? "loading" : "failed");
  const image = useRef(null);

  // An image served from cache can finish (or fail) before React attaches its handlers.
  useEffect(() => {
    const element = image.current;
    if (!element?.complete) return;
    setStatus(element.naturalWidth > 0 ? "loaded" : "failed");
  }, []);

  return (
    <div className={cx("relative isolate aspect-[2/3] overflow-hidden rounded-cover image-frame bg-surface-container-highest", className)}>
      {status === "failed" ? (
        <PosterArt label={alt} />
      ) : (
        <>
          {status === "loading" && <span aria-hidden="true" className="absolute inset-0 skeleton" />}
          <img
            ref={image}
            src={src}
            alt={alt}
            width={320}
            height={480}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            draggable={false}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("failed")}
            className={cx(
              "absolute inset-0 size-full object-cover transition-opacity duration-150 ease-out-cubic",
              status === "loaded" ? "opacity-100" : "opacity-0"
            )}
          />
        </>
      )}
    </div>
  );
};

export default CompetitionPoster;
