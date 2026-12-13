import { useRef } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import { formatScore } from "./format";
import Icon from "./Icon";
import { rovingIndex } from "./keys";

const STARS = [1, 2, 3, 4, 5];

/** How much of each star is filled for a score: 1, 0.5 or 0 (rounded to the nearest half). */
const fills = (score) => {
  const halves = Math.round(Math.min(Math.max(Number(score) || 0, 0), 5) * 2);
  return STARS.map((n) => (halves >= n * 2 ? 1 : halves === n * 2 - 1 ? 0.5 : 0));
};

/**
 * Rating stars (docs/design/web-design-system.md §11.14), monochrome: filled on-surface, empty outline, a half star
 * filled from the inline start.
 *
 * - Display: five 16 stars (14 in rows: `size={14}`) followed by the score («4.5»), one image named «التقييم 4.5 من 5».
 * - Input (`onChange` given): a radio group «تقييمك» of five 32 stars in 48 targets. The arrows change the value (in
 *   RTL the left arrow raises it, as the stars run from the start), Home/End jump to 1 and 5; each star is named
 *   «نجمة واحدة», «نجمتان», «3 نجوم»…
 */
const StarRating = ({ value = 0, onChange, size = 16, showScore = true, label, className }) => {
  const { t } = useTranslation();
  const stars = useRef([]);

  if (!onChange) {
    return (
      <span
        role="img"
        aria-label={t("ui.rating.label", { score: formatScore(value) })}
        className={cx("inline-flex items-center gap-1", className)}
      >
        <span className="inline-flex items-center">
          {fills(value).map((fill, index) => (
            <span key={index} className="relative inline-flex">
              <Icon icon={Star} size={size} className="text-outline" />
              {fill > 0 && (
                <Icon
                  icon={Star}
                  size={size}
                  className={cx(
                    "absolute inset-0 fill-current text-on-surface",
                    fill < 1 && "[clip-path:inset(0_50%_0_0)] rtl:[clip-path:inset(0_0_0_50%)]"
                  )}
                />
              )}
            </span>
          ))}
        </span>
        {showScore && (
          <span aria-hidden="true" className="text-label-md text-on-surface tabular-nums">
            {formatScore(value)}
          </span>
        )}
      </span>
    );
  }

  const current = Math.round(Number(value) || 0);
  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, STARS.length);
    if (next === null) return;
    event.preventDefault();
    onChange(STARS[next]);
    stars.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label ?? t("ui.rating.input")}
      className={cx("inline-flex items-center", className)}
    >
      {STARS.map((n, index) => {
        const checked = n === current;
        return (
          <button
            key={n}
            ref={(element) => {
              stars.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={t("ui.rating.star", { count: n })}
            tabIndex={checked || (current < 1 && n === 1) ? 0 : -1}
            onClick={() => onChange(n)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className="relative inline-flex size-12 items-center justify-center rounded-full state-layer"
          >
            <Icon icon={Star} size={32} className={n <= current ? "fill-current text-on-surface" : "text-outline"} />
          </button>
        );
      })}
    </div>
  );
};

export default StarRating;
