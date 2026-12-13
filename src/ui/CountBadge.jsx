import { cx } from "../utils/cx";
import { formatNumber } from "./format";

const TONES = {
  inverse: "bg-inverse-surface text-on-inverse-surface",
  neutral: "bg-surface-container-high text-on-surface-variant",
};

/**
 * A count (docs/design/web-design-system.md §11.11): label-sm digits in an 18px pill at least as wide as tall, «99+»
 * past 99. Inverted by default, never red; `tone="neutral"` for a count beside a tab's label. It is decorative: the
 * control it sits on says the count in its own name (pass `label` when nothing does).
 */
const CountBadge = ({ count, tone = "inverse", label, className }) => (
  <span
    // «99+» reads left to right: in RTL the plus would otherwise jump in front («+99»).
    dir="ltr"
    aria-hidden={label ? undefined : "true"}
    aria-label={label}
    role={label ? "img" : undefined}
    className={cx(
      "inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full px-1 text-label-sm tabular-nums",
      TONES[tone],
      className
    )}
  >
    {count > 99 ? "99+" : formatNumber(count)}
  </span>
);

export default CountBadge;
