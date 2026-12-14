import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Brings the element named by the address's #fragment into view once the page has drawn it (`ready`): a link to a
 * section of a legal page, or to a help topic, opened from another page or another site. The browser can't do it by
 * itself: the page's text arrives after the document has loaded, and the app scrolls to the top on every new page.
 */
export const useHashScroll = (ready = true) => {
  const { hash } = useLocation();

  useEffect(() => {
    if (!ready || hash.length < 2) return undefined;
    let id;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return undefined;
    }
    // After the frame: past the app's own scroll to the top of a new page.
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [hash, ready]);
};

export default useHashScroll;
