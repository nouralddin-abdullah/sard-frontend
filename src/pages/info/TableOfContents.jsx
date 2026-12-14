import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, TableOfContents as TocIcon } from "lucide-react";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

// Where a section counts as the one being read: its heading has passed this far below the top of the screen (the
// sticky header, 56/64, and some air).
const READING_LINE = 120;
const NONE = [];

/** The id of the section being read: the last whose heading has scrolled above the reading line, else the first. */
const useCurrentSection = (sections) => {
  const [current, setCurrent] = useState(sections[0]?.id ?? null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let found = sections[0]?.id ?? null;
      for (const section of sections) {
        const heading = document.getElementById(section.id);
        if (heading && heading.getBoundingClientRect().top <= READING_LINE) found = section.id;
      }
      // At the end of the page the last headings can't reach the reading line: the last section is the one being read
      // (or the one the address names, after a jump to it).
      const root = document.documentElement;
      if (sections.length && window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
        const named = decodeURIComponent(window.location.hash.slice(1));
        found = sections.some((section) => section.id === named) ? named : sections[sections.length - 1].id;
      }
      setCurrent(found);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections]);

  return current;
};

/**
 * The table of contents of a long text page (docs/design/web-design-system.md §12, "Text page"): a link to each `##`
 * section ([{ id, title }], document.js documentSections).
 *
 * - `aside` (from lg): the start column beside the text, sticky under the header, scrolling on its own when it is taller
 *   than the screen; the section being read is marked (aria-current="location", weight and the accent bar: "you are
 *   here", the accent's job).
 * - `disclosure` (below lg): a closed «المحتويات» card under the introduction; choosing a section closes it.
 */
const TableOfContents = ({ sections, variant = "aside", className }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const details = useRef(null);
  const current = useCurrentSection(variant === "aside" ? sections : NONE);

  if (sections.length === 0) return null;

  if (variant === "disclosure") {
    return (
      <details ref={details} className={cx("group my-6 rounded-card bg-surface-container", className)}>
        <summary className="relative flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-card px-4 state-layer [&::-webkit-details-marker]:hidden">
          <Icon icon={TocIcon} size={20} className="text-on-surface-variant" />
          <span className="min-w-0 flex-1 text-title-sm text-on-surface">{t("info.toc.title")}</span>
          <span className="text-body-sm text-on-surface-variant">{t("info.toc.count", { count: sections.length })}</span>
          <Icon
            icon={ChevronDown}
            size={20}
            className="text-on-surface-variant transition-transform duration-200 ease-out-cubic group-open:rotate-180"
          />
        </summary>
        <nav aria-label={t("info.toc.label")} className="pb-2">
          <ol>
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  onClick={() => {
                    if (details.current) details.current.open = false;
                  }}
                  className="relative flex min-h-12 items-center px-4 py-2 text-body-md text-on-surface-variant state-layer hover:text-on-surface"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </details>
    );
  }

  return (
    <nav
      aria-labelledby={titleId}
      className={cx(
        "sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain pb-6 scrollbar-none",
        className
      )}
    >
      <p id={titleId} className="mb-2 flex items-center gap-2 text-title-sm text-on-surface">
        <Icon icon={TocIcon} size={20} className="text-on-surface-variant" />
        {t("info.toc.title")}
      </p>
      <ol className="flex flex-col">
        {sections.map((section) => {
          const here = section.id === current;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={here ? "location" : undefined}
                ref={here ? (link) => link?.scrollIntoView?.({ block: "nearest", inline: "nearest" }) : undefined}
                className={cx(
                  "relative flex min-h-10 items-center rounded-badge py-2 ps-4 pe-2 text-body-md state-layer",
                  "before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full",
                  here
                    ? "font-bold text-on-surface before:bg-accent"
                    : "text-on-surface-variant hover:text-on-surface before:bg-transparent"
                )}
              >
                {section.title}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default TableOfContents;
