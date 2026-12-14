import { useEffect, useRef, useState } from "react";
import { cx } from "../../utils/cx";

/**
 * A cover's colours as a faint wash behind its card (docs/design/page-inventory.md Phase 1A: «a blurred cover
 * backdrop»). Drawn from the cover's own <img> (found in `coverBox`) onto an 8×12 canvas once it has loaded, then scaled
 * up, which the browser smooths into a soft gradient: no second download, a canvas is never an LCP candidate, and no
 * CSS blur (a blur filter cost about 20 ms on every tap of the page at 4× CPU in Phase 1A-b, and looked the same at this
 * opacity). Faint enough that the card's text keeps 4.5:1 over any cover (Phase 1A-b, L5): the --cover-wash token
 * (theme.css) is 12% in the dark theme and 10% in the light, where the worst case, an all-white cover on dark or an
 * all-black one on light, still leaves on-surface-variant at 4.59:1 and 4.62:1 (12% on light would leave 4.41). The
 * card needs `relative isolate overflow-hidden`.
 */
const CoverWash = ({ coverBox, src }) => {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const image = coverBox.current?.querySelector("img");
    const target = canvas.current;
    if (!image || !target) return undefined;
    const draw = () => {
      try {
        target.getContext("2d")?.drawImage(image, 0, 0, target.width, target.height);
        setReady(true);
      } catch {
        // No canvas: the card stays on its plain tone.
      }
    };
    if (image.complete && image.naturalWidth > 0) draw();
    else image.addEventListener("load", draw, { once: true });
    return () => image.removeEventListener("load", draw);
  }, [coverBox, src]);

  // The canvas reaches 96px past the card on every side, so the card shows the gentler middle of the gradient (it
  // clips the rest).
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -inset-24 -z-10">
      <canvas
        ref={canvas}
        width={8}
        height={12}
        className={cx(
          "block size-full transition-opacity duration-150 ease-out-cubic",
          ready ? "opacity-(--cover-wash)" : "opacity-0"
        )}
      />
    </span>
  );
};

export default CoverWash;
