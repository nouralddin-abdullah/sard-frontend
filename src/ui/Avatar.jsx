import { useCallback, useState } from "react";
import { UserRound } from "lucide-react";
import { cx } from "../utils/cx";
import AvatarFrame from "./AvatarFrame";
import Icon from "./Icon";

// docs/design/web-design-system.md §11.11: 24 author line, 32 header and replies, 40 comments and menus, 48
// notifications and followers, 96 / 128 profile. In the frames' shop (§11.18): 76 the grid, 132 and 192 the sheets, 176
// and 240 the large one.
const SIZES = {
  24: "size-6",
  32: "size-8",
  40: "size-10",
  48: "size-12",
  64: "size-16",
  76: "size-19",
  96: "size-24",
  128: "size-32",
  132: "size-33",
  176: "size-44",
  192: "size-48",
  240: "size-60",
};

// Tashkeel and tatweel don't count as the first letter («الشَّبح» shows «ش»).
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/** The letter the fallback shows: the first letter or digit of the name, after a leading «ال», as in the app. */
const avatarInitial = (name) => {
  const clean = String(name ?? "")
    .replace(MARKS, "")
    .trim();
  const rest = clean.length > 3 && clean.startsWith("ال") ? clean.slice(2) : clean;
  return (rest.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toLocaleUpperCase();
};

/**
 * A member's picture (docs/design/web-design-system.md §11.11): a circle with the 6% image frame on
 * surface-container-highest. Without a picture, or when it fails to load, it shows the name's first letter (800, 40% of
 * the size, on-surface-variant). `decorative` when the name is written next to it (alt=""); otherwise the name is its
 * accessible name.
 *
 * `frame` is the one the member wears, as it comes beside `badge` in every answer that has a member (or null): drawn round
 * the picture and over its edge, wider than it, taking no room (AvatarFrame). So nothing here may clip it: the picture is
 * round by itself. `moving` lets it move: only where one picture is large.
 * `isPreview` shows it while there are no frames for the members yet (the admins' page).
 */
const Avatar = ({ src, name = "", size = 40, decorative = false, frame = null, moving = false, isPreview = false, className }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const letter = avatarInitial(name);

  // A picture served from the cache can fail before React attaches onError.
  const checkLoaded = useCallback(
    (image) => {
      if (image?.complete && image.naturalWidth === 0 && image.currentSrc) setFailedSrc(src);
    },
    [src]
  );

  return (
    <span
      role={!showImage && !decorative && name ? "img" : undefined}
      aria-label={!showImage && !decorative && name ? name : undefined}
      className={cx(
        "relative isolate inline-flex shrink-0 items-center justify-center rounded-full bg-surface-container-highest image-frame",
        SIZES[size] ?? SIZES[40],
        className
      )}
    >
      {showImage ? (
        <img
          ref={checkLoaded}
          src={src}
          alt={decorative ? "" : name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className="size-full rounded-full object-cover"
        />
      ) : letter ? (
        <span
          aria-hidden="true"
          className="font-extrabold leading-none text-on-surface-variant"
          style={{ fontSize: `${size * 0.025}rem` }}
        >
          {letter}
        </span>
      ) : (
        <Icon icon={UserRound} size={Math.round(size * 0.5)} className="text-on-surface-variant" />
      )}
      {frame?.stillImage && <AvatarFrame frame={frame} moving={moving} isPreview={isPreview} />}
    </span>
  );
};

export default Avatar;
