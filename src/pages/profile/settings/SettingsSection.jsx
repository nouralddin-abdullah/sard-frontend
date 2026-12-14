import { useId } from "react";
import Card from "../../../ui/Card";
import { cx } from "../../../utils/cx";

/**
 * One card of /settings (docs/design/page-inventory.md Phase 4): its h2 (title-md, title-lg from lg) and an optional
 * line under it, then the content. `id` is the anchor the desktop list of sections links to; a jump there stops 24px
 * under the sticky header (index.css's scroll-padding-top keeps the header clear; scroll-mt-6 adds the air). `action` (a compact text link such as «عرض ملفي») sits at the heading's end.
 */
const SettingsSection = ({ id, title, description, action, children, className }) => {
  const headingId = useId();
  return (
    <Card as="section" id={id} aria-labelledby={headingId} className={cx("scroll-mt-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} tabIndex={-1} className="text-title-md text-on-surface outline-hidden lg:text-title-lg">
          {title}
        </h2>
        {action && <div className="-me-3 -my-2 shrink-0">{action}</div>}
      </div>
      {description && <p className="mt-1 text-body-md text-on-surface-variant">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
};

export default SettingsSection;
