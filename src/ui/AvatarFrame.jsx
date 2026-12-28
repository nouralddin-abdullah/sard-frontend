import { useCallback, useEffect, useState } from "react";
import { useFramesSwitch } from "../hooks/app/useAppConfig";
import { cx } from "../utils/cx";
import useMediaQuery, { REDUCED_MOTION } from "./useMediaQuery";

// 1.2 times as wide as the picture, on its centre: the member's picture is the middle 240 of a frame's 288. Outside the
// layout, over the picture's 6% ring, and never in the way of a press.
const PLACE = "pointer-events-none absolute -start-[10%] -top-[10%] z-1 size-[120%] max-w-none select-none";

/** Whether something this page is made of is still on its way: the page itself, or a picture in view. */
const isLoading = () =>
  document.readyState !== "complete" ||
  [...document.images].some((image) => {
    const box = image.complete ? null : image.getClientRects()[0];
    return Boolean(box) && box.bottom > 0 && box.top < window.innerHeight;
  });

/**
 * Calls `start` once the page is seen, has loaded what it shows and has nothing to do, after 5 seconds of being seen at the
 * latest. Returns its undoing.
 */
const whenIdle = (start) => {
  let latest = Date.now() + 5000;
  let timer;
  let idle;
  const look = () => {
    // In a tab behind another nobody sees it move.
    if (document.visibilityState === "hidden") {
      document.addEventListener("visibilitychange", seen);
      return;
    }
    if (isLoading() && Date.now() < latest) timer = setTimeout(look, 250);
    else if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1000 });
    else timer = setTimeout(start, 200);
  };
  const seen = () => {
    if (document.visibilityState === "hidden") return;
    document.removeEventListener("visibilitychange", seen);
    latest = Date.now() + 5000;
    look();
  };
  timer = setTimeout(look);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
};

/** The moving one (up to 2 MB): asked for when the page is idle, and unseen until it is decoded. `onRun(src)`, null when it goes. */
const MovingFrame = ({ src, isRunning, onRun }) => {
  const [isIdle, setIsIdle] = useState(false);
  useEffect(() => whenIdle(() => setIsIdle(true)), []);
  useEffect(() => () => onRun(null), [onRun]);
  if (!isIdle) return null;

  const run = async ({ currentTarget: image }) => {
    try {
      await image.decode();
    } catch {
      return; // The still one stays.
    }
    if (image.isConnected) onRun(src);
  };
  return (
    <img
      src={src}
      alt=""
      decoding="sync"
      fetchPriority="low"
      draggable={false}
      onLoad={run}
      className={cx(PLACE, !isRunning && "opacity-0")}
    />
  );
};

/**
 * A member's frame round her picture (docs/design/web-design-system.md §11.18), inside an Avatar. The still one; with
 * `moving`, the moving one in its place as soon as that is ready, unless she asked for less motion or to save data. It is
 * an ornament (alt=""), and nothing at all while the app config doesn't say there are frames (but for
 * the admins' `isPreview`), or when it can't load.
 */
const AvatarFrame = ({ frame, moving = false, isPreview = false }) => {
  const { on } = useFramesSwitch();
  const isCalm = useMediaQuery(REDUCED_MOTION);
  const [failed, setFailed] = useState(null);
  const [running, setRunning] = useState(null);

  // One served from the cache can fail before React attaches onError.
  const src = frame.stillImage;
  const checkLoaded = useCallback(
    (image) => {
      if (image?.complete && image.naturalWidth === 0 && image.currentSrc) setFailed(src);
    },
    [src]
  );

  if (!(on || isPreview) || failed === src) return null;
  const moves = moving && Boolean(frame.image) && !isCalm && navigator.connection?.saveData !== true;
  const isRunning = moves && running === frame.image;
  return (
    <>
      <img
        ref={checkLoaded}
        src={src}
        alt=""
        // The large one is seen at once, and may be the largest thing on the page.
        loading={moving ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onError={() => setFailed(src)}
        className={cx(PLACE, isRunning && "opacity-0")}
      />
      {moves && <MovingFrame key={frame.image} src={frame.image} isRunning={isRunning} onRun={setRunning} />}
    </>
  );
};

export default AvatarFrame;
