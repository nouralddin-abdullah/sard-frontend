import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, ChevronRight, Gift, Lock, MessageSquare, RotateCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatNumber } from "../../../ui/format";

/** The auto-next countdown, in seconds (D5: a short, visible countdown; never a jump without it). */
const AUTO_NEXT_SECONDS = 5;

/**
 * Auto-next (D5): once the end card comes into view after she has scrolled to it (a chapter that fits the screen
 * never starts it), count down AUTO_NEXT_SECONDS on the next-chapter button and then open it. «إلغاء» stops it for
 * this chapter; scrolling the card away pauses it (it starts over when the card is back). Off unless `enabled`, and
 * while anything is open over the page (`paused`: the comments, a gift…): it never leaves a sheet she is using.
 */
const useAutoNext = ({ enabled, cardRef, onGo }) => {
  const [seconds, setSeconds] = useState(null);
  const [cancelled, setCancelled] = useState(false);
  const goRef = useRef(onGo);
  useEffect(() => {
    goRef.current = onGo;
  }, [onGo]);

  useEffect(() => {
    const card = cardRef.current;
    if (!enabled || cancelled || !card || typeof IntersectionObserver !== "function") {
      setSeconds(null);
      return undefined;
    }
    let seenAway = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          seenAway = true;
          setSeconds(null);
        } else if (seenAway && entry.intersectionRatio >= 0.6) {
          setSeconds((value) => value ?? AUTO_NEXT_SECONDS);
        }
      },
      { threshold: [0, 0.6] }
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, [enabled, cancelled, cardRef]);

  useEffect(() => {
    if (seconds === null) return undefined;
    if (seconds <= 0) {
      goRef.current();
      return undefined;
    }
    const timer = setTimeout(() => setSeconds((value) => (value === null ? null : value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return { seconds, cancel: () => setCancelled(true) };
};

/**
 * The end of the chapter (docs/design/web-design-system.md §6): a surface-container card under «نهاية الفصل» with the
 * next chapter as the primary button (its title; a lock and the early-access offer when it is locked for her; «وصلت
 * إلى آخر فصل منشور» after the last one), the chapter's comments with their count («اكتب أول تعليق» when there are
 * none), a gift for the author and add to a reading list. With auto-next on, the next button counts down first.
 * The next chapter comes from the novel's chapter list (`list`): while it loads, a line in the button's place; when it
 * failed (or there is no connection), that is said, with «إعادة المحاولة» (`onRetryList`). Never «آخر فصل» without it.
 */
const EndOfChapterCard = ({
  next,
  nextHref,
  nextLocked,
  list = "ready",
  onRetryList,
  retryingList = false,
  autoNext,
  paused = false,
  comments,
  onNext,
  onLockedNext,
  onComments,
  onGift,
  onAddToList,
}) => {
  const { t } = useTranslation();
  const card = useRef(null);
  const nextTitle = next ? next.title?.trim() || t("novel.untitledChapter") : "";
  const { seconds, cancel } = useAutoNext({ enabled: Boolean(autoNext && next && !nextLocked && !paused), cardRef: card, onGo: onNext });
  const counting = seconds !== null;

  return (
    <section ref={card} aria-labelledby="chapter-end" className="mt-10 rounded-card bg-surface-container p-4 lg:p-5">
      <p id="chapter-end" className="text-label-md text-on-surface-variant">
        {t("reader.end.label")}
      </p>
      <div className="mt-3 flex flex-col gap-3">
        {next && !nextLocked && (
          <div className="flex items-center gap-2">
            {/* The primary button's look (§11.5) on a link whose long chapter title shortens with an ellipsis. */}
            <Anchor
              href={nextHref}
              rel="next"
              className="relative inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 text-label-lg text-on-primary state-layer"
            >
              <span className="min-w-0 truncate">
                {counting ? t("reader.end.countdown", { seconds: formatNumber(seconds) }) : t("reader.end.next", { title: nextTitle })}
              </span>
              <Icon icon={ChevronRight} size={20} mirror />
            </Anchor>
            {counting && (
              <Button variant="text" icon={X} onClick={cancel} className="shrink-0">
                {t("ui.cancel")}
              </Button>
            )}
          </div>
        )}
        {counting && (
          <p role="status" className="sr-only">
            {t("reader.end.countdownSpoken", { seconds: AUTO_NEXT_SECONDS })}
          </p>
        )}
        {next && nextLocked && (
          <div className="flex flex-col gap-3 rounded-input bg-surface-container-high p-4">
            <p className="flex items-center gap-2 text-body-md text-on-surface">
              <Icon icon={Lock} size={16} />
              {t("reader.end.nextLocked", { title: nextTitle })}
            </p>
            <Button onClick={() => onLockedNext(next)} fullWidth>
              {t("reader.end.unlock")}
            </Button>
          </div>
        )}
        {list === "loading" && (
          <SkeletonRegion label={t("reader.end.loadingNext")}>
            {/* The next button's shape (48 tall, round ends). */}
            <Skeleton variant="avatar" className="h-12 w-full" />
          </SkeletonRegion>
        )}
        {list === "failed" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="min-w-0 flex-1 text-body-md text-on-surface">{t("reader.end.listFailed")}</p>
            <Button variant="tonal" size="compact" icon={RotateCw} loading={retryingList} onClick={onRetryList}>
              {t("ui.retry")}
            </Button>
          </div>
        )}
        {list === "ready" && !next && <p className="text-body-lg text-on-surface">{t("reader.end.last")}</p>}
        <div className="flex items-center gap-2">
          <Button variant="outlined" icon={MessageSquare} onClick={onComments} className="min-w-0 flex-1">
            <span className="truncate">
              {comments > 0
                ? t("reader.end.comments", { count: comments, formatted: formatNumber(comments) })
                : t("reader.end.firstComment")}
            </span>
          </Button>
          <IconButton variant="circle" icon={Gift} label={t("reader.end.gift")} onClick={onGift} />
          <IconButton variant="circle" icon={BookmarkPlus} label={t("reader.end.addToList")} onClick={onAddToList} />
        </div>
      </div>
    </section>
  );
};

export default EndOfChapterCard;
