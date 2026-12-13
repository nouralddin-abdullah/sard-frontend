import { cx } from "../utils/cx";
import Icon from "./Icon";

const VARIANTS = {
  neutral: "bg-surface-container-high text-on-surface-variant",
  // «جديد» is state, so the accent is allowed here (§3.2).
  new: "bg-accent-container text-accent-text",
};

/**
 * A pill (docs/design/web-design-system.md §11.11): a 24-tall label-md badge with an optional 14 icon. `neutral` for
 * status, «الكاتب», «جارية» and counts of chapters; `new` for «جديد».
 */
const Pill = ({ variant = "neutral", icon, className, children }) => (
  <span
    className={cx(
      "inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-badge px-2 text-label-md",
      VARIANTS[variant] ?? VARIANTS.neutral,
      className
    )}
  >
    {icon && <Icon icon={icon} size={14} />}
    {children}
  </span>
);

export default Pill;
