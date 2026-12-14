import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../../../utils/cx";

// Where a card counts as the one being read: its top has passed this far below the top of the screen (the sticky
// header, 64, and some air), as on the legal pages' table of contents (src/pages/info/TableOfContents.jsx).
const READING_LINE = 120;

/** The id of the card being read: the last whose top has scrolled above the reading line, else the first. */
const useCurrentSection = (ids) => {
  const [current, setCurrent] = useState(ids[0] ?? null);
  const key = ids.join(" ");

  useEffect(() => {
    const list = key ? key.split(" ") : [];
    let frame = 0;
    const update = () => {
      frame = 0;
      let found = list[0] ?? null;
      for (const id of list) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= READING_LINE) found = id;
      }
      // At the end of the page the last cards can't reach the line: the one the address names after a jump to it, else
      // the last.
      const root = document.documentElement;
      if (list.length && window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
        const named = decodeURIComponent(window.location.hash.slice(1));
        found = list.includes(named) ? named : list[list.length - 1];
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
  }, [key]);

  return current;
};

/**
 * The settings' list of cards beside them from 1024 (sticky under the header): a link to each, and the card being read
 * marked as on the legal pages' table of contents (aria-current="location", weight and the accent bar, "you are
 * here"). `sections`: [{ id, title }].
 */
const SectionNav = ({ sections }) => {
  const { t } = useTranslation();
  const current = useCurrentSection(sections.map((section) => section.id));

  return (
    <nav aria-label={t("account.settings.sections")} className="hidden self-start lg:sticky lg:top-24 lg:block">
      <ul className="flex flex-col gap-1">
        {sections.map((section) => {
          const here = section.id === current;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={here ? "location" : undefined}
                className={cx(
                  "relative flex min-h-10 items-center rounded-badge py-2 ps-4 pe-2 text-label-lg state-layer",
                  "before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full",
                  here
                    ? "text-on-surface before:bg-accent"
                    : "font-medium text-on-surface-variant before:bg-transparent hover:text-on-surface"
                )}
              >
                {section.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default SectionNav;
