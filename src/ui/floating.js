// Positions a floating element (a menu or tooltip in the top layer) next to its trigger with @floating-ui/dom
// (docs/design/web-design-system.md §11.10). The library loads on first use, so pages that never open a menu or show a
// tooltip don't download it.

let library = null;
const load = () => (library ??= import("@floating-ui/dom"));

/**
 * Keeps `floating` beside `reference` while it is shown (scroll, resize, layout changes) and returns a function that
 * stops. The element gets `data-placed` once it has its first position, so it can stay transparent until then.
 */
export const anchor = (reference, floating, { placement = "bottom-end", gap = 8 } = {}) => {
  let stopped = false;
  let stopUpdates = () => {};
  load().then(({ autoUpdate, computePosition, flip, offset, shift }) => {
    if (stopped || !reference.isConnected || !floating.isConnected) return;
    stopUpdates = autoUpdate(reference, floating, () => {
      computePosition(reference, floating, {
        placement,
        strategy: "fixed",
        middleware: [offset(gap), flip(), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        if (stopped) return;
        // floating-ui answers in physical viewport coordinates; it already resolves "end" for RTL.
        floating.style.left = `${x}px`; // design-ok: physical coordinates from floating-ui
        floating.style.top = `${y}px`;
        floating.setAttribute("data-placed", "");
      });
    });
  });
  return () => {
    stopped = true;
    stopUpdates();
    floating.removeAttribute("data-placed");
  };
};
