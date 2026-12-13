import { useEffect, useState } from "react";

/**
 * Whether the page has scrolled under a sticky bar (docs/design/web-design-system.md §11.1: the header's hairline). An
 * IntersectionObserver watches `sentinel`, an empty element right after the bar in the flow: once it passes under the
 * bar's bottom edge, the page has scrolled under it. The root margin follows the bar's height (56, 64 from lg).
 */
const useScrolled = (barRef, sentinelRef) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const bar = barRef.current;
    const sentinel = sentinelRef.current;
    if (!bar || !sentinel || typeof IntersectionObserver !== "function") return undefined;
    let observer = null;
    let height = -1;
    const observe = () => {
      if (bar.offsetHeight === height) return;
      height = bar.offsetHeight;
      observer?.disconnect();
      observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting), {
        rootMargin: `-${height}px 0px 0px 0px`,
      });
      observer.observe(sentinel);
    };
    observe();
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(observe) : null;
    resize?.observe(bar);
    return () => {
      observer?.disconnect();
      resize?.disconnect();
    };
  }, [barRef, sentinelRef]);

  return scrolled;
};

export default useScrolled;
