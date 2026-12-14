import { cloneElement, useCallback, useEffect, useRef } from "react";
import { anchor } from "./floating";
import useMediaQuery, { CAN_HOVER, supportsPopover } from "./useMediaQuery";

const DELAY = 500;

const setRef = (ref, value) => {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
};

/**
 * The desktop tooltip of an icon button (docs/design/web-design-system.md §11.10): its `label` (the button's
 * aria-label) in an inverted badge 8px under it, after 500ms of hover or at once on keyboard focus. Only where the
 * pointer hovers; never on touch. It repeats the button's name, so it is hidden from screen readers, and holds nothing
 * found nowhere else. It is a manual popover, so it shows above dialogs and menus (the top layer); without the Popover
 * API there is no tooltip.
 *
 *   <Tooltip label="مشاركة"><button aria-label="مشاركة">…</button></Tooltip>
 */
const Tooltip = ({ label, children }) => {
  const canHover = useMediaQuery(CAN_HOVER);
  const enabled = Boolean(label) && canHover && supportsPopover;
  const trigger = useRef(null);
  const tip = useRef(null);
  const timer = useRef(0);
  const stop = useRef(null);

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    stop.current?.();
    stop.current = null;
    try {
      if (tip.current?.matches(":popover-open")) tip.current.hidePopover();
    } catch {
      // Already being hidden.
    }
  }, []);

  // Shown from a timer, never inside the focus or pointer event: that event can come while another popover (a menu
  // this button opens) is being shown, and the browser refuses a second show then.
  const show = useCallback((delay) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const element = tip.current;
      if (!element || !trigger.current?.isConnected || element.matches(":popover-open")) return;
      // Not over the menu or sheet this button has open: its name is already the menu's.
      if (trigger.current.getAttribute("aria-expanded") === "true") return;
      try {
        element.showPopover();
      } catch {
        return; // Another popover operation is running: no tooltip this time.
      }
      stop.current = anchor(trigger.current, element, { placement: "bottom", gap: 8 });
    }, delay);
  }, []);

  useEffect(() => hide, [hide]);

  // A button that opens a menu: hide the tooltip the moment the menu opens (by keyboard, the tooltip of the focus is up).
  useEffect(() => {
    const element = trigger.current;
    if (!enabled || !element || typeof MutationObserver !== "function") return undefined;
    const observer = new MutationObserver(() => {
      if (element.getAttribute("aria-expanded") === "true") hide();
    });
    observer.observe(element, { attributes: true, attributeFilter: ["aria-expanded"] });
    return () => observer.disconnect();
  }, [enabled, hide]);

  if (!enabled) return children;

  const child = children;
  const call = (name, event) => child.props[name]?.(event);

  return (
    <>
      {cloneElement(child, {
        ref: (element) => {
          trigger.current = element;
          setRef(child.props.ref, element);
        },
        onPointerEnter: (event) => {
          call("onPointerEnter", event);
          if (event.pointerType === "mouse") show(DELAY);
        },
        onPointerLeave: (event) => {
          call("onPointerLeave", event);
          hide();
        },
        onPointerDown: (event) => {
          call("onPointerDown", event);
          hide();
        },
        onFocus: (event) => {
          call("onFocus", event);
          if (event.currentTarget.matches(":focus-visible")) show(0);
        },
        onBlur: (event) => {
          call("onBlur", event);
          hide();
        },
        onKeyDown: (event) => {
          call("onKeyDown", event);
          if (event.key === "Escape") hide();
        },
      })}
      <span
        ref={tip}
        popover="manual"
        aria-hidden="true"
        className="pointer-events-none inset-auto m-0 max-w-64 rounded-badge border-0 bg-inverse-surface px-2 py-1 text-label-md text-on-inverse-surface opacity-0 shadow-floating transition-opacity duration-150 ease-out-cubic data-placed:opacity-100"
      >
        {label}
      </span>
    </>
  );
};

export default Tooltip;
