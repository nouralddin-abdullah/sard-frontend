import { cx } from "../utils/cx";

/**
 * A loading placeholder in the shape of what comes (docs/design/web-design-system.md §11.12): the `skeleton` utility
 * (surface-container-highest, a gentle shimmer that stops under reduced motion). Variants: `cover` (2:3, radius 6),
 * `avatar` (round; size it with className), `text` (`lines` rows at the line height of the text style passed in
 * className, the last one at 60%), `block` (radius 16). Decorative: wrap a region in SkeletonRegion.
 */
const Skeleton = ({ variant = "block", lines = 1, className }) => {
  if (variant === "text") {
    return (
      <span aria-hidden="true" className={cx("flex flex-col", className)}>
        {Array.from({ length: lines }, (_, index) => (
          <span key={index} className="flex h-[1lh] items-center">
            <span
              className={cx("h-[0.7em] rounded-full skeleton", index === lines - 1 && lines > 1 ? "w-3/5" : "w-full")}
            />
          </span>
        ))}
      </span>
    );
  }
  const shape = {
    cover: "aspect-[2/3] rounded-cover",
    avatar: "rounded-full",
    block: "rounded-card",
  }[variant];
  return <span aria-hidden="true" className={cx("block skeleton", shape, className)} />;
};

export default Skeleton;
