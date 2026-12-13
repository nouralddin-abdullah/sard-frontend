import { cx } from "../utils/cx";

/**
 * A card or panel (docs/design/web-design-system.md §11.7): surface-container, radius 16, padding 16 (20 from lg), no
 * border. A card inside a card steps up one tone (`nested`). For a whole-card link, give the title's <a>
 * `after:absolute after:inset-0` and the card `interactive` (relative + state layer); actions inside get `relative z-10`.
 */
const Card = ({ as = "div", nested = false, interactive = false, padded = true, className, children, ...props }) => {
  const Element = as;
  return (
    <Element
      className={cx(
        "rounded-card",
        nested ? "bg-surface-container-high" : "bg-surface-container",
        padded && "p-4 lg:p-5",
        interactive && "relative state-layer",
        className
      )}
      {...props}
    >
      {children}
    </Element>
  );
};

export default Card;
