import { memo, useEffect, useRef, useState } from "react";
import { cx } from "../../../utils/cx";

/**
 * The novel page's backdrop (docs/design/page-inventory.md Phase 1B: «a blurred-cover backdrop fading into surface»):
 * the cover's colours, drawn from the page's own cover <img> (inside `coverBox`) onto an 8×12 canvas once it has
 * loaded and scaled up, which the browser smooths into a soft wash. No second download, never an LCP candidate, and no
 * CSS blur filter (it cost about 20 ms per tap at 4× CPU on the home, Phase 1A-b). At the --cover-wash opacity
 * (theme.css: 12% dark, 10% light) every text over it keeps 4.5:1, and it fades into the page towards its bottom.
 * The parent needs `relative isolate`.
 */
const CoverBackdrop = ({ coverBox, src }) => {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const box = coverBox.current;
    const target = canvas.current;
    if (!box || !target) return undefined;
    let image = null;
    let live = true;
    const paint = (source) => {
      if (!live || source !== image) return;
      try {
        target.getContext("2d")?.drawImage(source, 0, 0, target.width, target.height);
        setReady(true);
      } catch {
        // No canvas: the page keeps its plain surface.
      }
    };
    // Decoded off the main thread first (decode()), so drawing the cover doesn't decode it synchronously.
    const draw = () => {
      const source = image;
      if (typeof source.decode === "function") source.decode().then(() => paint(source), () => paint(source));
      else paint(source);
    };
    const attach = () => {
      const next = box.querySelector("img");
      if (next === image) return;
      image?.removeEventListener("load", draw);
      image = next;
      if (!image) return;
      if (image.complete && image.naturalWidth > 0) draw();
      else image.addEventListener("load", draw);
    };
    attach();
    // The cover's <img> is replaced when it falls back to its other address (NovelCover).
    const observer = typeof MutationObserver === "function" ? new MutationObserver(attach) : null;
    observer?.observe(box, { childList: true, subtree: true });
    return () => {
      live = false;
      observer?.disconnect();
      image?.removeEventListener("load", draw);
    };
  }, [coverBox, src]);

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-112 overflow-hidden [mask-image:linear-gradient(to_bottom,black_45%,transparent)] lg:h-128"
    >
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

// Re-rendered only when its own props change (the page re-renders as each of its answers arrives).
export default memo(CoverBackdrop);
