import { useRef } from "react";
import { cx } from "../utils/cx";
import { edgeFade, revealFocusedItem, useScrollEdges } from "./useScrollEdges";

/**
 * A row of chips (docs/design/web-design-system.md §11.6): gap 8; it scrolls sideways on mobile, fading the edge where
 * more chips hide, and wraps from lg. The padding (taken back with a negative margin) keeps the chips' 48 touch
 * targets and focus rings inside the scroller, which clips; Tab brings a partly hidden chip fully into view, its ring
 * kept clear of the edge by the scroll padding.
 */
const ChipRow = ({ label, className, children }) => {
  const scroller = useRef(null);
  const fade = edgeFade(useScrollEdges(scroller));

  return (
    <div
      ref={scroller}
      role={label ? "group" : undefined}
      aria-label={label}
      style={fade.style}
      onFocus={revealFocusedItem}
      className={cx(
        "-mx-1.5 -my-2 flex gap-2 overflow-x-auto scroll-px-1.5 px-1.5 py-2 scrollbar-none lg:flex-wrap lg:overflow-visible",
        fade.className,
        className
      )}
    >
      {children}
    </div>
  );
};

export default ChipRow;
