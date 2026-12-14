import { Children, useId, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import IconButton from "../IconButton";
import SectionHeader from "../SectionHeader";
import { scrollBehavior } from "../useMediaQuery";
import { edgeFade, revealFocusedItem, useScrollEdges } from "../useScrollEdges";

/**
 * A horizontal rail of novels (docs/design/web-design-system.md §11.8), replacing Swiper: a CSS scroll-snap row that
 * runs into the page gutters, items 112 wide (128 from md, 148 from lg; `itemClassName` sets other widths), fading the
 * edge where more hide. On desktop, and wherever the pointer is a mouse, two circle buttons in the section header
 * scroll by 80% of the width (Previous at the inline start), each disabled at its end; on touch the row is swiped, and
 * Tab brings each item fully into view (revealFocusedItem). Children are the items (NovelTile); each goes in an <li>.
 *
 *   <Shelf title="الأكثر رواجًا" href="/search?sort=trending">{novels.map((n) => <NovelTile … />)}</Shelf>
 */
const ITEM = "w-28 md:w-32 lg:w-37";

const Shelf = ({ title, href, seeAllLabel, as, itemClassName = ITEM, className, children }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const scroller = useRef(null);
  const edges = useScrollEdges(scroller);
  const fade = edgeFade(edges);
  const scrollable = edges.start || edges.end;

  const scroll = (direction) => {
    const element = scroller.current;
    if (!element) return;
    const rtl = getComputedStyle(element).direction === "rtl";
    element.scrollBy({ left: direction * (rtl ? -1 : 1) * element.clientWidth * 0.8, behavior: scrollBehavior() });
  };

  return (
    <section aria-labelledby={headingId} className={className}>
      <SectionHeader
        id={headingId}
        title={title}
        as={as}
        href={href}
        seeAllLabel={seeAllLabel}
        actions={
          scrollable && (
            <div className="ms-2 hidden gap-2 lg:flex [@media(pointer:fine)]:flex">
              <IconButton
                icon={ChevronLeft}
                mirror
                variant="circle"
                label={t("ui.previous")}
                disabled={!edges.start}
                onClick={() => scroll(-1)}
                className="lg:size-10"
              />
              <IconButton
                icon={ChevronRight}
                mirror
                variant="circle"
                label={t("ui.next")}
                disabled={!edges.end}
                onClick={() => scroll(1)}
                className="lg:size-10"
              />
            </div>
          )
        }
      />
      <ul
        ref={scroller}
        style={fade.style}
        onFocus={revealFocusedItem}
        className={cx(
          "-mx-4 -my-1 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 py-1 scrollbar-none",
          "md:-mx-6 md:gap-4 md:scroll-px-6 md:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8",
          fade.className
        )}
      >
        {Children.toArray(children).map((child, index) => (
          <li key={child.key ?? index} className={cx("shrink-0 snap-start", itemClassName)}>
            {child}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Shelf;
