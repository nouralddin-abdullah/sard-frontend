import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import BadgePicture from "../../ui/BadgePicture";
import { edgeFade, useScrollEdges } from "../../ui/useScrollEdges";
import { levelAsks } from "../../components/badges/badge-model";
import { cx } from "../../utils/cx";

/**
 * A badge's levels from the first to the last: those she has in colour, hers with a light behind it, the others in greys,
 * and under each what it asks for. A long chain scrolls sideways, starting where she is.
 */
const LevelChain = ({ badge }) => {
  const { t } = useTranslation();
  const scroller = useRef(null);
  const fade = edgeFade(useScrollEdges(scroller));

  useEffect(() => {
    const row = scroller.current;
    const hers = row?.querySelector("[data-hers]");
    if (!hers || row.scrollWidth <= row.clientWidth) return;
    const [box, rect] = [row.getBoundingClientRect(), hers.getBoundingClientRect()];
    row.scrollBy({ left: rect.left + rect.width / 2 - (box.left + box.width / 2), behavior: "instant" });
  }, []);

  return (
    <ol
      ref={scroller}
      aria-label={t("badges.one.levels")}
      style={fade.style}
      className={cx("-mx-2 -my-3 flex overflow-x-auto px-2 py-3 scrollbar-none", fade.className)}
    >
      {badge.levels.map((level, index) => {
        const earned = level.level <= badge.level;
        const hers = level.level === badge.level;
        const asks = levelAsks(t, badge, level);
        return (
          <li
            key={level.level}
            data-hers={hers ? "" : undefined}
            className="flex max-w-28 min-w-16 flex-1 flex-col items-center gap-1 text-center first:ms-auto last:me-auto"
          >
            <span className="sr-only">
              {[t("badges.level", { level: level.level }), earned ? level.did : level.hint, earned ? null : t("badges.notYet")]
                .filter(Boolean)
                .join("، ")}
            </span>
            <span aria-hidden="true" className="flex w-full items-center">
              <span className={cx("h-0.5 min-w-1 flex-1", index > 0 && "bg-surface-container-highest")} />
              <span className="relative w-14 shrink-0 sm:w-16">
                {hers && (
                  <span className="absolute -inset-2 rounded-full bg-radial from-on-surface/25 from-55% to-transparent to-70%" />
                )}
                <BadgePicture src={level.image} earned={earned} loading="eager" />
              </span>
              <span className={cx("h-0.5 min-w-1 flex-1", index < badge.levels.length - 1 && "bg-surface-container-highest")} />
            </span>
            <span aria-hidden="true" className="flex flex-col">
              <span className={cx("text-title-sm tabular-nums", earned ? "text-on-surface" : "text-on-surface-variant")}>{asks.number}</span>
              {asks.unit && <span className="text-body-sm text-on-surface-variant">{asks.unit}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export default LevelChain;
