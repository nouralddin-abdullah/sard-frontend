// Positions a floating element (a menu or tooltip in the top layer) next to its trigger with @floating-ui/dom
// (docs/design/web-design-system.md §11.10). The library loads on first use, so pages that never open a menu or show a
// tooltip don't download it.

let library = null;
// A failed download (offline, a chunk gone after a deploy) is forgotten, so the next menu tries again.
const load = () =>
  (library ??= import("@floating-ui/dom").catch((error) => {
    library = null;
    throw error;
  }));

/** Starts downloading the library before it is needed (a menu trigger's first hover or focus), so opening is instant. */
export const preloadFloating = () => {
  load().catch(() => {
    // Opening will try again, and falls back to placeWithoutLibrary.
  });
};

/**
 * Where the library can't load: a plain placement under (or above, if there is no room) the trigger, aligned to its
 * start or end in the page's direction and kept 8px inside the screen. It doesn't follow scrolling, but the element is
 * visible and usable.
 */
const placeWithoutLibrary = (reference, floating, placement, gap) => {
  const trigger = reference.getBoundingClientRect();
  const width = floating.offsetWidth;
  const height = floating.offsetHeight;
  const rtl = getComputedStyle(reference).direction === "rtl";
  const [side, align = "center"] = placement.split("-");
  let x = trigger.left + (trigger.width - width) / 2;
  if (align !== "center") {
    const toRight = (align === "end") !== rtl; // "end" is the right edge in LTR, the left one in RTL
    x = toRight ? trigger.right - width : trigger.left;
  }
  let y = side === "top" ? trigger.top - gap - height : trigger.bottom + gap;
  if (y + height > window.innerHeight - 8 && trigger.top - gap - height >= 8) y = trigger.top - gap - height;
  x = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - width - 8));
  y = Math.max(8, y);
  floating.style.left = `${x}px`; // design-ok: physical viewport coordinates
  floating.style.top = `${y}px`;
  floating.setAttribute("data-placed", "");
};

/**
 * Keeps `floating` beside `reference` while it is shown (scroll, resize, layout changes) and returns a function that
 * stops. The element gets `data-placed` once it has its first position, so it can stay transparent until then.
 */
export const anchor = (reference, floating, { placement = "bottom-end", gap = 8 } = {}) => {
  let stopped = false;
  let stopUpdates = () => {};
  const usable = () => !stopped && reference.isConnected && floating.isConnected;
  load()
    .then(({ autoUpdate, computePosition, flip, offset, shift }) => {
      if (!usable()) return;
      stopUpdates = autoUpdate(reference, floating, () => {
        computePosition(reference, floating, {
          placement,
          strategy: "fixed",
          middleware: [offset(gap), flip(), shift({ padding: 8 })],
        }).then(({ x, y }) => {
          if (stopped) return;
          // floating-ui answers in physical viewport coordinates; it already resolves "end" for RTL.
          floating.style.left = `${x}px`; // design-ok: physical coordinates from floating-ui
          floating.style.top = `${y}px`;
          floating.setAttribute("data-placed", "");
        });
      });
    })
    .catch(() => {
      // The menu or tooltip waits for data-placed to show (opacity 0 until then): never leave it invisible.
      if (usable()) placeWithoutLibrary(reference, floating, placement, gap);
    });
  return () => {
    stopped = true;
    stopUpdates();
    floating.removeAttribute("data-placed");
  };
};
