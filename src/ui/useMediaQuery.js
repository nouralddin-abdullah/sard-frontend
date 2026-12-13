import { useCallback, useSyncExternalStore } from "react";

const list = (query) =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query) : null;

/** Whether a media query matches, kept current as it changes (`fallback` where matchMedia is missing). */
const useMediaQuery = (query, fallback = false) => {
  const subscribe = useCallback(
    (onChange) => {
      const media = list(query);
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => list(query)?.matches ?? fallback,
    () => fallback
  );
};

export default useMediaQuery;

/** Menus become popovers from here; below it they are sheets (docs/design/web-design-system.md §11.10). */
export const WIDE = "(min-width: 48rem)";
/** A pointer that hovers (desktop): tooltips show only there. */
export const CAN_HOVER = "(hover: hover)";
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** The Popover API (top layer, light dismiss). Where it is missing, menus fall back to sheets and tooltips to none. */
// `in`, not Object.hasOwn: this runs when the entry loads, and Object.hasOwn is missing before Safari 15.4 / Chrome 93,
// where it would stop the whole site from rendering.
export const supportsPopover = typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;

/** Smooth, unless the reader asked for reduced motion (CSS cannot override an explicit "smooth" from a script). */
export const scrollBehavior = () => (list(REDUCED_MOTION)?.matches ? "auto" : "smooth");
