import { Children } from "react";
import { cx } from "../../utils/cx";

/**
 * A grid of novels (docs/design/web-design-system.md §11.8): 3 columns, 4 from sm, 5 from md, 6 from lg, 7 from xl;
 * 12 between columns (16 from md, 20 from xl) and 20 between rows. Children are the items (NovelTile with
 * COVER_SIZES.grid); each goes in an <li>. `narrow`: the grid sits in a page's main column beside a side column from
 * lg (the profile), so it keeps the tiles' width there with 4 columns, 5 from xl.
 */
const CoverGrid = ({ label, narrow = false, className, children }) => (
  <ul
    aria-label={label}
    className={cx(
      "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 md:gap-x-4 xl:gap-x-5",
      narrow ? "lg:grid-cols-4 xl:grid-cols-5" : "lg:grid-cols-6 xl:grid-cols-7",
      className
    )}
  >
    {Children.toArray(children).map((child, index) => (
      <li key={child.key ?? index} className="min-w-0">
        {child}
      </li>
    ))}
  </ul>
);

export default CoverGrid;
