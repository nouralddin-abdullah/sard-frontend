import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { edgeFade, useScrollEdges } from "../../ui/useScrollEdges";
import { cx } from "../../utils/cx";

/**
 * The box around a table in a text page. A table wider than the column scrolls sideways in this box, never the page;
 * the edge with more to see fades (edge-fade-auto). While it scrolls it is a named, focusable region, so the keyboard
 * can scroll it too. The table is its direct child (the legal pages' spec measures this box).
 */
const TableBox = ({ children }) => {
  const { t } = useTranslation();
  const box = useRef(null);
  const edges = useScrollEdges(box);
  const fade = edgeFade(edges);
  const scrolls = edges.start || edges.end;
  return (
    <div
      ref={box}
      role={scrolls ? "region" : undefined}
      aria-label={scrolls ? t("info.table") : undefined}
      tabIndex={scrolls ? 0 : undefined}
      style={fade.style}
      className={cx("my-6 overflow-x-auto overscroll-x-contain", fade.className)}
    >
      {children}
    </div>
  );
};

export default TableBox;
