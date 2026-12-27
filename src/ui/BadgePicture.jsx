import { useState } from "react";
import { Award } from "lucide-react";
import { cx } from "../utils/cx";
import Icon from "./Icon";

/**
 * A badge's large picture (docs/design/web-design-system.md §11.17), as wide as `className` makes it. Its colours are its
 * own; one that isn't `earned` is the same picture in greys (the `unearned` utility). Only drawn (alt=""): the words
 * beside it say what it is. A disc holds its place until the picture is there, with a medal's outline when it can't load.
 */
const BadgePicture = ({ src, earned = true, loading = "lazy", className }) => {
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(null);
  const broken = !src || failed === src;
  return (
    <span className={cx("relative block aspect-square shrink-0", className)}>
      {/* As large as the medal is in its picture, which has a little air around it. */}
      {(broken || loaded !== src) && (
        <span className="absolute inset-[7%] flex items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant">
          {broken && <Icon icon={Award} size={28} className="max-h-1/2 max-w-1/2" />}
        </span>
      )}
      {!broken && (
        <img
          src={src}
          alt=""
          width={512}
          height={512}
          loading={loading}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
          className={cx("relative size-full object-contain", !earned && "unearned")}
        />
      )}
    </span>
  );
};

export default BadgePicture;
