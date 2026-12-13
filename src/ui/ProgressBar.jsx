import { cx } from "../utils/cx";

/**
 * A progress bar (docs/design/web-design-system.md §11.12): 3px, a surface-container-highest track filled with the
 * accent from the inline start. Reading progress and uploads. `label` names it for screen readers; `valueText` says the
 * value in words when a percentage isn't the right reading («الفصل 3 من 12»).
 */
const ProgressBar = ({ value = 0, max = 100, label, valueText, className }) => {
  const clamped = Math.min(Math.max(Number(value) || 0, 0), max);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className={cx("h-0.75 w-full overflow-hidden rounded-full bg-surface-container-highest", className)}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${(clamped / max) * 100}%` }} />
    </div>
  );
};

export default ProgressBar;
