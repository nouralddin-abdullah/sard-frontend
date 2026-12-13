import { cx } from "../utils/cx";

/**
 * The unread dot (docs/design/web-design-system.md §11.11): 8px, accent. State is never colour alone, so it always
 * carries hidden text (`label`, «غير مقروء» or a fuller sentence). `ring` cuts it out of an icon it sits on.
 */
const Dot = ({ label, ring = false, className }) => (
  <span className={cx("inline-flex", className)}>
    <span aria-hidden="true" className={cx("size-2 rounded-full bg-accent", ring && "ring-2 ring-surface")} />
    {label && <span className="sr-only">{label}</span>}
  </span>
);

export default Dot;
