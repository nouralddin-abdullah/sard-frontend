import { cx } from "../../utils/cx";

/**
 * The "you are here" bar of the header links and the bottom nav (docs/design/web-design-system.md §11.1, §11.2): 3×18,
 * rounded, accent, centred under its label or icon with inset-inline 0 and auto margins (no translate). Its parent is
 * `relative`. Decorative: the link carries aria-current.
 */
const NavIndicator = ({ className = "bottom-1" }) => (
  <span
    aria-hidden="true"
    className={cx("pointer-events-none absolute inset-x-0 mx-auto h-[3px] w-[18px] rounded-full bg-accent", className)}
  />
);

export default NavIndicator;
