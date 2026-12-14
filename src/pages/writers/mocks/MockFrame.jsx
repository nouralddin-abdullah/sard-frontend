import { cx } from "../../../utils/cx";

/**
 * An illustration made of the app's own pieces (a chapter, a gift row, the studio): drawn, not a picture, so it follows
 * the theme and weighs nothing. It is decoration for a screen reader (the page's text says the same), inert to the
 * pointer, and its caption says it is an example, so no figure in it reads as a promise.
 */
const MockFrame = ({ caption, className, children }) => (
  <figure className={cx("flex flex-col gap-3", className)}>
    <div aria-hidden="true" className="pointer-events-none select-none">
      {children}
    </div>
    <figcaption className="text-center text-body-sm text-on-surface-variant">{caption}</figcaption>
  </figure>
);

export default MockFrame;
