import { useEffect, useState } from "react";
import { scrollBehavior } from "./useMediaQuery";

const NONE = { start: false, end: false };

/**
 * Which inline edges of a horizontal scroller hide more content: { start, end }. Updated on scroll and whenever the
 * scroller or its items change size (fonts, images). Works in both directions: in RTL, scrollLeft runs from 0 at the
 * start to negative values.
 */
export const useScrollEdges = (ref) => {
  const [edges, setEdges] = useState(NONE);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const update = () => {
      const max = element.scrollWidth - element.clientWidth;
      const position = Math.abs(element.scrollLeft);
      const next = { start: max > 1 && position > 1, end: max > 1 && position < max - 1 };
      setEdges((previous) => (previous.start === next.start && previous.end === next.end ? previous : next));
    };

    // The sizes are read when the ResizeObserver reports, after the browser's own layout (its first report comes right
    // after observe()), not here: reading them as the effect runs forced a layout of the whole page (about 90 ms at 4x
    // CPU on the novel page, Phase 1B). Without ResizeObserver, read them now and on every change.
    element.addEventListener("scroll", update, { passive: true });
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    const observeItems = () => {
      if (!resize) return;
      resize.disconnect();
      resize.observe(element);
      for (const child of element.children) resize.observe(child);
    };
    if (resize) observeItems();
    else update();
    const mutations =
      typeof MutationObserver === "function"
        ? new MutationObserver(() => (resize ? observeItems() : update()))
        : null;
    mutations?.observe(element, { childList: true });

    return () => {
      element.removeEventListener("scroll", update);
      resize?.disconnect();
      mutations?.disconnect();
    };
  }, [ref]);

  return edges;
};

/** The class and CSS variables that fade the hidden edges (the edge-fade-auto utility in theme.css). */
export const edgeFade = ({ start, end }) =>
  start || end
    ? {
        className: "edge-fade-auto",
        style: { "--fade-start": start ? "24px" : "0px", "--fade-end": end ? "24px" : "0px" },
      }
    : { className: "", style: undefined };

const keyboardFocus = (element) => {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true; // a browser without :focus-visible
  }
};

/**
 * onFocus for a horizontal scroller: when the keyboard moves focus to an item only partly in view, scroll the item
 * fully into view (browsers leave a partly visible item where it is, its focus ring cut off by the scroller). The
 * scroller's scroll-padding keeps room for the ring. Focus from a tap or a click is left alone, so nothing moves under
 * the pointer.
 */
export const revealFocusedItem = (event) => {
  const scroller = event.currentTarget;
  const target = event.target;
  if (target === scroller || !keyboardFocus(target)) return;
  const item = Array.from(scroller.children).find((child) => child.contains(target));
  if (!item) return;
  const box = scroller.getBoundingClientRect();
  const rect = item.getBoundingClientRect();
  if (rect.left >= box.left - 0.5 && rect.right <= box.right + 0.5) return;
  item.scrollIntoView({ block: "nearest", inline: "nearest", behavior: scrollBehavior() });
};
