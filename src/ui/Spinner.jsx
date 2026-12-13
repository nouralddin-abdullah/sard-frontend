import { LoaderCircle } from "lucide-react";
import { cx } from "../utils/cx";
import Icon from "./Icon";

/**
 * The spinner (docs/design/web-design-system.md §11.12): LoaderCircle turning, 16 inside buttons and 24 alone. With a
 * `label` it is a polite status that says so («جارٍ التحميل…»); without one it is decorative (a button says aria-busy).
 * Under reduced motion it stands still.
 */
const Spinner = ({ size = 24, label, className }) => {
  const icon = <Icon icon={LoaderCircle} size={size} className={cx("animate-spin", !label && className)} />;
  if (!label) return icon;
  return (
    <span role="status" className={cx("inline-flex", className)}>
      {icon}
      <span className="sr-only">{label}</span>
    </span>
  );
};

export default Spinner;
