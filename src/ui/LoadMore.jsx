import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import Button from "./Button";
import ErrorRetryPanel from "./ErrorRetryPanel";

/**
 * «عرض المزيد» for feeds (docs/design/web-design-system.md §11.13): a tonal button, full width on mobile and centered
 * on desktop. It presses itself when it comes within 600px of the screen, for the first `autoPages` pages only, then
 * waits for a click so the footer stays reachable. A spinner while fetching; ErrorRetryPanel when a page failed. When
 * `loadedCount` (the items shown) grows, a polite live region says «تم تحميل {n} نتائج».
 *
 *   <LoadMore hasMore={hasNextPage} loading={isFetchingNextPage} error={nextPageError}
 *     onLoadMore={fetchNextPage} pagesLoaded={data.pages.length} loadedCount={items.length} />
 */
const LoadMore = ({
  onLoadMore,
  hasMore,
  loading = false,
  error,
  onRetry,
  pagesLoaded = 1,
  autoPages = 3,
  loadedCount,
  className,
}) => {
  const { t } = useTranslation();
  const sentinel = useRef(null);
  const [announcement, setAnnouncement] = useState("");
  const [lastCount, setLastCount] = useState(loadedCount);
  const auto = hasMore && !loading && !error && pagesLoaded < autoPages;

  // Announce what a load added (state derived during render: React re-renders at once, before painting).
  if (loadedCount !== lastCount) {
    setLastCount(loadedCount);
    if (typeof loadedCount === "number" && typeof lastCount === "number" && loadedCount > lastCount) {
      setAnnouncement(t("ui.loadMore.loaded", { count: loadedCount - lastCount }));
    }
  }

  useEffect(() => {
    const element = sentinel.current;
    if (!auto || !element || typeof IntersectionObserver !== "function") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          onLoadMore?.();
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [auto, onLoadMore, pagesLoaded]);

  return (
    <div className={className}>
      {error ? (
        <ErrorRetryPanel error={error} onRetry={onRetry ?? onLoadMore} retrying={loading} />
      ) : (
        hasMore && (
          <div ref={sentinel} className="flex justify-center">
            <Button variant="tonal" loading={loading} onClick={onLoadMore} className={cx("w-full md:w-auto")}>
              {t("ui.loadMore.button")}
            </Button>
          </div>
        )
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
};

export default LoadMore;
