import { useRef } from "react";
import { cx } from "../utils/cx";
import { edgeFade, useScrollEdges } from "./useScrollEdges";

/**
 * A row of chips (docs/design/web-design-system.md §11.6): gap 8; it scrolls sideways on mobile, fading the edge where
 * more chips hide, and wraps from lg. The padding (taken back with a negative margin) keeps the chips' 48 touch
 * targets and focus rings inside the scroller, which clips.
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
      className={cx(
        "-mx-1 -my-2 flex gap-2 overflow-x-auto px-1 py-2 scrollbar-none lg:flex-wrap lg:overflow-visible",
        fade.className,
        className
      )}
    >
      {children}
    </div>
  );
};

export default ChipRow;
