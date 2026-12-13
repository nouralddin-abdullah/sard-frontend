import { cx } from "../utils/cx";
import Icon from "./Icon";

/**
 * Nothing to show yet (docs/design/web-design-system.md §11.12): a centered column at most 320 wide: a 64
 * surface-container-high circle with a 28 icon, the title (title-sm), a line of text (body-sm, on-surface-variant) and
 * an optional action (a compact primary Button). Warm, short Arabic copy. The guest version of the library and the
 * notifications uses the same layout with «تسجيل الدخول».
 */
const EmptyState = ({ icon, title, description, action, titleAs = "p", role, className, children }) => {
  const Title = titleAs;
  return (
    <div role={role} className={cx("mx-auto flex max-w-80 flex-col items-center py-10 text-center", className)}>
      <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={icon} size={28} className="text-on-surface-variant" />
      </span>
      <Title className="mt-4 text-title-sm text-on-surface">{title}</Title>
      {description && <p className="mt-1 text-body-sm text-on-surface-variant">{description}</p>}
      {children}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

export default EmptyState;
