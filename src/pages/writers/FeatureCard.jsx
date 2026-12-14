import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

/**
 * One reason or fact on a writer page, as a list item card: the icon in a 48 circle one tone up, the h3, and a line or
 * two about it. On phones the icon sits at the start of the row; from sm the card stacks for the grid, unless `row`
 * keeps it a row at every width (a card with a short line in a wide column).
 */
const FeatureCard = ({ icon, title, text, row = false, className }) => (
  <li className={cx("flex gap-3 rounded-card bg-surface-container p-4 lg:p-5", !row && "sm:flex-col", className)}>
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
      <Icon icon={icon} size={24} className="text-on-surface" />
    </span>
    <div className={cx("flex min-w-0 flex-col gap-1", row && "justify-center")}>
      <h3 className="text-title-sm text-on-surface">{title}</h3>
      <p className="text-body-md text-on-surface-variant">{text}</p>
    </div>
  </li>
);

export default FeatureCard;
