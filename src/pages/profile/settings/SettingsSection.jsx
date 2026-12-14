import { useId } from "react";
import Card from "../../../ui/Card";
import { cx } from "../../../utils/cx";

/**
 * One card of /settings (docs/design/page-inventory.md Phase 4): its h2 (title-md, title-lg from lg) and an optional
 * line under it, then the content. `id` is the anchor the desktop list of sections links to; the sticky header is
 * kept clear when it scrolls there.
 */
const SettingsSection = ({ id, title, description, children, className }) => {
  const headingId = useId();
  return (
    <Card as="section" id={id} aria-labelledby={headingId} className={cx("scroll-mt-24", className)}>
      <h2 id={headingId} tabIndex={-1} className="text-title-md text-on-surface outline-hidden lg:text-title-lg">
        {title}
      </h2>
      {description && <p className="mt-1 text-body-md text-on-surface-variant">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
};

export default SettingsSection;
