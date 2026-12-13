// Arrow-key movement for roving-focus widgets (tabs, segmented controls, radio groups, star input, menus), read the way
// the row is laid out: in RTL the left arrow goes to the next item (docs/design/web-design-system.md §10).

/** +1 (next), -1 (previous) or null. Left/Right follow the element's direction; Up/Down count unless `vertical` is false. */
export const arrowStep = (event, { vertical = true } = {}) => {
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  switch (event.key) {
    case "ArrowLeft":
      return rtl ? 1 : -1;
    case "ArrowRight":
      return rtl ? -1 : 1;
    case "ArrowDown":
      return vertical ? 1 : null;
    case "ArrowUp":
      return vertical ? -1 : null;
    default:
      return null;
  }
};

/** The index a key moves to among `count` items: arrows wrap, Home and End jump. Null for any other key. */
export const rovingIndex = (event, index, count, options) => {
  if (count === 0) return null;
  if (event.key === "Home") return 0;
  if (event.key === "End") return count - 1;
  const step = arrowStep(event, options);
  if (step === null) return null;
  return ((index < 0 ? (step > 0 ? -1 : 0) : index) + step + count) % count;
};
