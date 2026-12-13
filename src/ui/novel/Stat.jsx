import { cx } from "../../utils/cx";
import Icon from "../Icon";

/**
 * A stat (docs/design/web-design-system.md §11.8): a 16 icon and the number in label-md on-surface-variant, 4 apart;
 * stats sit 16 apart (gap-x-4 on their row). `label` is what a screen reader hears instead («1.2 ألف قراءة»).
 */
const Stat = ({ icon, value, label, className }) => (
  <span className={cx("inline-flex items-center gap-1 text-label-md text-on-surface-variant", className)}>
    {icon && <Icon icon={icon} size={16} />}
    <span aria-hidden={label ? "true" : undefined} className="tabular-nums">
      {value}
    </span>
    {label && <span className="sr-only">{label}</span>}
  </span>
);

export default Stat;
