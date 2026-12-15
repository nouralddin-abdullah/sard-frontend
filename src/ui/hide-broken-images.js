// Stored HTML that the site renders as it is (a chapter paragraph from before format v1, a wiki article) can hold an
// <img> whose address no longer answers. The site's global image handler used to hide those; it is gone (Phase 7), and
// every image the app draws itself handles its own failure. For these containers only, a failed picture is hidden, so
// a dead link shows nothing instead of the browser's broken-image icon and its alt text.

const hide = (image) => {
  image.hidden = true;
};

// "error" doesn't bubble, so the container listens in the capture phase.
const onError = (event) => {
  if (event.target instanceof HTMLImageElement) hide(event.target);
};

/**
 * A ref callback for a container of stored HTML: hides each <img> inside it that fails to load, now or later (the
 * HTML can change), including one that failed before the container was attached (from the cache). React 19 calls the
 * returned function when the container goes.
 *
 *   <div ref={hideBrokenImages} dangerouslySetInnerHTML={{ __html }} />
 */
export const hideBrokenImages = (container) => {
  if (!container) return undefined;
  container.addEventListener("error", onError, true);
  for (const image of container.querySelectorAll("img")) {
    if (image.complete && image.naturalWidth === 0 && image.getAttribute("src")) hide(image);
  }
  return () => container.removeEventListener("error", onError, true);
};
