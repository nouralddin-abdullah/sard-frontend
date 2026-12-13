import { cx } from "../utils/cx";

/**
 * Every icon on the site (docs/design/web-design-system.md §9): a Lucide icon at stroke 1.55, as in the app.
 *
 *   <Icon icon={Bell} size={24} />            decorative (aria-hidden), the usual case
 *   <Icon icon={Lock} size={16} label="…" />  role="img" with that name, when nothing next to it says it
 *   <Icon icon={ChevronRight} mirror />        flipped in RTL: back, next, chevrons, reply, log in/out, undo/redo…
 *
 * Sizes: 26 bottom nav, 24 bars and icon buttons, 20 in buttons and menus, 16 stats and chips, 28 empty/error states.
 */
const Icon = ({ icon, size = 24, label, mirror = false, className, ...props }) => {
  const Glyph = icon;
  return (
    <Glyph
      size={size}
      strokeWidth={1.55}
      aria-hidden={label ? undefined : "true"}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      focusable="false"
      className={cx("shrink-0", mirror && "rtl:-scale-x-100", className)}
      {...props}
    />
  );
};

export default Icon;
