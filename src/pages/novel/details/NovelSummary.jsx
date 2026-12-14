import { memo, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import { cx } from "../../../utils/cx";

/**
 * «القصة»: the novel's summary in body-lg, its own line breaks kept, cut to six lines with «المزيد» when it is longer
 * (the whole text is in the page either way; the cut is CSS). Expanding changes the height at once (no animated
 * height, §13). The author's text gets dir="auto".
 */
const NovelSummary = ({ summary }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const textId = useId();
  const text = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  // Measured when the browser lays the page out anyway (a ResizeObserver reports after layout, before paint), never
  // by reading sizes during React's commit, which forced a whole extra layout of the page (75 ms at 4x CPU).
  useEffect(() => {
    const element = text.current;
    if (!element || expanded) return undefined;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    if (typeof ResizeObserver !== "function") {
      const frame = requestAnimationFrame(measure);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded, summary]);

  const clean = String(summary ?? "").trim();
  if (!clean) return null;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("novel.story")}
      </h2>
      <p
        ref={text}
        id={textId}
        dir="auto"
        className={cx("text-body-lg break-words whitespace-pre-line text-on-surface", !expanded && "line-clamp-6")}
      >
        {clean}
      </p>
      {(overflowing || expanded) && (
        <Button
          variant="text"
          size="compact"
          trailingIcon={expanded ? ChevronUp : ChevronDown}
          aria-expanded={expanded}
          aria-controls={textId}
          onClick={() => setExpanded((open) => !open)}
          className="-ms-3 mt-1"
        >
          {expanded ? t("novel.less") : t("novel.more")}
        </Button>
      )}
    </section>
  );
};

// Re-rendered only when its own props change (the page re-renders as each of its answers arrives).
export default memo(NovelSummary);
