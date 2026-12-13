import { cx } from "../../utils/cx";
import Container from "../../ui/Container";

// Blocks under the first screen skip layout and paint until they come near the viewport (content-visibility: auto),
// and their lazy covers wait with them: on a slow phone the featured cover (the LCP image) no longer shares the
// connection with the forty covers below it. contain-intrinsic-size holds their place until then ("auto": the size
// they had once shown). The 4px of padding, taken back by the margin, keeps focus rings at their edges unclipped (the
// containment clips paint to the box).
const DEFERRED = "-my-1 py-1 [content-visibility:auto]";

/**
 * One block of the home: the page column (Container: max-w-page and the gutters) around a section. `deferred` for
 * blocks under the first screen, with `estimate` (px) as their height until they first show. The block is the full
 * width, so a shelf that runs into the gutters stays inside it.
 */
const HomeBlock = ({ deferred = false, estimate = 380, className, children }) => (
  <div
    // A section that has nothing to show renders nothing: then the block goes too, with the gap it would leave.
    className={cx("has-[>div:empty]:hidden", deferred && DEFERRED, className)}
    style={deferred ? { containIntrinsicSize: `auto ${estimate}px` } : undefined}
  >
    <Container>{children}</Container>
  </div>
);

export default HomeBlock;
