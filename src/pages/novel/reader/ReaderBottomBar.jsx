import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Lock, MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Icon from "../../../ui/Icon";
import { formatCompact, formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import { scrollProgress } from "./reader";

/**
 * The 3px reading progress along the bar's top edge (§11.12 ProgressBar's look). It follows the scroll without
 * rendering React: the fill is scaled on the compositor and the value written to its attributes once a frame.
 */
const ReadingProgress = () => {
  const { t } = useTranslation();
  const track = useRef(null);
  const fill = useRef(null);

  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const update = () => {
      frame = 0;
      const root = document.documentElement;
      const value = scrollProgress(window.scrollY, root.scrollHeight, window.innerHeight);
      if (fill.current) fill.current.style.transform = `scaleX(${value / 100})`;
      const rounded = Math.round(value);
      if (rounded !== shown && track.current) {
        shown = rounded;
        track.current.setAttribute("aria-valuenow", String(rounded));
        track.current.setAttribute("aria-valuetext", t("reader.progressValue", { percent: rounded }));
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Not at once: reading the page's height right after the first render would lay the whole chapter out inside
    // that render's task; in the next frame it is the layout the browser does anyway.
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The text grows when a picture loads or the size changes: the same scroll is then a different share of it.
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [t]);

  return (
    <div
      ref={track}
      role="progressbar"
      aria-label={t("reader.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-0.75 w-full overflow-hidden bg-surface-container-highest"
    >
      <div ref={fill} className="h-full w-full bg-accent ltr:origin-left rtl:origin-right" style={{ transform: "scaleX(0)" }} />
    </div>
  );
};

/**
 * Previous or next: a real link to the chapter (`a href`, crawlable, middle-click opens a tab), an icon on phones and
 * the words from md. A chapter in early access she hasn't unlocked shows a small lock and goes through the gate
 * (`onLocked`: sign in, or the subscription sheet) instead of opening. At either end of the novel it stays in place,
 * disabled, so the bar's layout never moves.
 */
const ChapterStep = ({ direction, chapter, href, locked, onLocked }) => {
  const { t } = useTranslation();
  const next = direction === "next";
  const label = next ? t("reader.nextChapter") : t("reader.previousChapter");
  const icon = next ? ChevronRight : ChevronLeft;
  const classes = "relative inline-flex h-12 min-w-12 items-center justify-center gap-1 rounded-full px-3 text-label-lg lg:h-10";
  if (!chapter) {
    return (
      <button type="button" disabled aria-label={label} className={cx(classes, "text-on-surface/38")}>
        {next ? null : <Icon icon={icon} size={24} mirror />}
        <span className="hidden md:inline">{label}</span>
        {next ? <Icon icon={icon} size={24} mirror /> : null}
      </button>
    );
  }
  const name = chapter.title?.trim() || t("novel.untitledChapter");
  return (
    <Anchor
      href={href}
      rel={next ? "next" : "prev"}
      aria-label={locked ? t("reader.lockedStep", { label, title: name }) : t("reader.step", { label, title: name })}
      onClick={(event) => {
        if (!locked) return;
        event.preventDefault();
        onLocked(chapter);
      }}
      className={cx(classes, "text-on-surface state-layer")}
    >
      {!next && <Icon icon={icon} size={24} mirror />}
      <span className="hidden md:inline">{label}</span>
      {next && (
        <span className="relative inline-flex">
          <Icon icon={icon} size={24} mirror />
          {locked && (
            <span className="absolute -bottom-1 -end-1 flex size-4 items-center justify-center rounded-full bg-surface">
              <Icon icon={Lock} size={12} />
            </span>
          )}
        </span>
      )}
    </Anchor>
  );
};

/**
 * The reader's bottom bar (docs/design/web-design-system.md §12 «Reader»): 56 tall plus the safe area, in thumb reach,
 * with the reading progress on its top edge: the previous chapter, the chapter's comments (the bubble and the count) and
 * the next chapter. Fixed to the bottom; it slides down out of view, clipped, when the bars hide. Its row is the content
 * width on desktop.
 */
const ReaderBottomBar = ({ visible, barRef, previous, next, hrefOf, lockedOf, onLocked, comments, commentsOpen, onOpenComments }) => {
  const { t } = useTranslation();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 overflow-hidden">
      <nav
        ref={barRef}
        aria-label={t("reader.chapterNav")}
        data-visible={visible ? "" : undefined}
        className={cx(
          "pointer-events-auto bg-surface pb-[env(safe-area-inset-bottom)] transition-transform duration-250 ease-out-cubic",
          !visible && "translate-y-full"
        )}
      >
        <ReadingProgress />
        <div className="mx-auto flex h-14 w-full max-w-content items-center justify-between gap-2 px-1 md:px-4">
          <ChapterStep
            direction="previous"
            chapter={previous}
            href={previous ? hrefOf(previous) : undefined}
            locked={lockedOf(previous)}
            onLocked={onLocked}
          />
          <button
            type="button"
            onClick={onOpenComments}
            aria-haspopup="dialog"
            aria-expanded={commentsOpen}
            aria-label={t("reader.chapterComments", { count: comments, formatted: formatNumber(comments) })}
            className="relative inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-full px-4 text-label-lg text-on-surface state-layer lg:h-10"
          >
            <Icon icon={MessageSquare} size={24} />
            {comments > 0 && (
              <span aria-hidden="true" className="tabular-nums">
                {formatCompact(comments)}
              </span>
            )}
          </button>
          <ChapterStep direction="next" chapter={next} href={next ? hrefOf(next) : undefined} locked={lockedOf(next)} onLocked={onLocked} />
        </div>
      </nav>
    </div>
  );
};

export default ReaderBottomBar;
