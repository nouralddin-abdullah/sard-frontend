import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { cx } from "../utils/cx";
import { anchor, preloadFloating } from "./floating";
import { MenuContext } from "./menu-context";
import Sheet from "./Sheet";
import useMediaQuery, { WIDE, supportsPopover } from "./useMediaQuery";

// menuitemradio: a choice that stays in the menu (the theme row of the account menu, ThemeControl variant="menu").
const ITEMS = '[role="menuitem"], [role="menuitemradio"]';

const itemsOf = (menu) => [...(menu?.querySelectorAll(ITEMS) ?? [])];
const focusItem = (menu, which) => {
  const list = itemsOf(menu);
  (which === "last" ? list[list.length - 1] : list[0])?.focus();
};

/**
 * A menu (docs/design/web-design-system.md §11.10). From 768 it is a popover (popover="auto": light dismiss, top
 * layer) placed by @floating-ui/dom at the trigger's bottom-end, 8 away, flipping and shifting to stay on screen; below
 * 768 (or without the Popover API) the same items open in a Sheet as an action sheet.
 *
 * Keyboard: the trigger opens it with Enter, Space or a click (ArrowDown/ArrowUp open it on the first/last item); inside,
 * ArrowDown/ArrowUp move with wrap, Home/End jump, Escape closes and puts focus back on the trigger. As a popover, Tab
 * closes it and moves on from the trigger (APG); as a sheet, the items are in the tab order too and Tab stays inside the
 * sheet, like any other sheet (its trap wraps, × included).
 *
 * `trigger` renders the button and must spread the props it gets (ref, aria-*, handlers) onto it:
 *
 *   <Menu label="خيارات التعليق" trigger={(props) => <IconButton icon={EllipsisVertical} label="خيارات" {...props} />}>
 *     <MenuItem icon={Flag} onSelect={report}>إبلاغ</MenuItem>
 *     <MenuSeparator />
 *     <MenuItem icon={Trash2} destructive onSelect={askToDelete}>حذف</MenuItem>
 *   </Menu>
 */
const Menu = ({ label, trigger, children, placement = "bottom-end", className }) => {
  const id = useId();
  const wide = useMediaQuery(WIDE);
  const popover = wide && supportsPopover;
  // Open in which form: a menu opened as a sheet doesn't count as open once a resize makes it a popover (and back), so
  // aria-expanded never claims a menu that isn't shown.
  const mode = popover ? "popover" : "sheet";
  const [openAs, setOpenAs] = useState(null);
  const [lastMode, setLastMode] = useState(mode);
  if (lastMode !== mode) {
    // The form changed (a resize across 768): the menu closes rather than reappearing in the other form later.
    setLastMode(mode);
    setOpenAs(null);
  }
  const open = openAs === mode;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const focusOnOpen = useRef("first");

  // Popover mode: the trigger toggles the popover natively (popovertarget), which also keeps a click on the trigger
  // from re-opening a menu that light dismiss just closed. Opening places it and focuses an item.
  useEffect(() => {
    const menu = menuRef.current;
    if (!popover || !menu) return undefined;
    let stop = null;
    const onToggle = (event) => {
      if (event.newState === "open") {
        setOpenAs("popover");
        stop?.();
        stop = anchor(triggerRef.current, menu, { placement });
        focusItem(menu, focusOnOpen.current);
        focusOnOpen.current = "first";
      } else {
        setOpenAs(null);
        stop?.();
        stop = null;
      }
    };
    menu.addEventListener("toggle", onToggle);
    return () => {
      menu.removeEventListener("toggle", onToggle);
      stop?.();
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [popover, placement]);

  const close = useCallback(
    ({ restoreFocus = true } = {}) => {
      if (popover) {
        if (menuRef.current?.matches(":popover-open")) menuRef.current.hidePopover();
        if (restoreFocus) triggerRef.current?.focus();
      } else {
        // The Sheet gives focus back to the trigger when it closes.
        setOpenAs(null);
      }
    },
    [popover]
  );

  const openOn = (which) => {
    focusOnOpen.current = which;
    if (popover) {
      const menu = menuRef.current;
      if (menu?.matches(":popover-open")) focusItem(menu, which);
      else menu?.showPopover();
    } else {
      setOpenAs("sheet");
    }
  };

  const triggerProps = {
    ref: triggerRef,
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": id,
    ...(popover ? { popoverTarget: id } : { onClick: () => openOn("first") }),
    // The positioning library loads on first use: start it as soon as the trigger is approached.
    onPointerEnter: popover ? preloadFloating : undefined,
    onFocus: popover ? preloadFloating : undefined,
    onKeyDown: (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openOn(event.key === "ArrowUp" ? "last" : "first");
      }
    },
  };

  const onMenuKeyDown = (event) => {
    const list = itemsOf(menuRef.current);
    const index = list.indexOf(document.activeElement);
    const move = (next) => {
      event.preventDefault();
      list[(next + list.length) % list.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        return move(index + 1);
      case "ArrowUp":
        return move(index < 0 ? -1 : index - 1);
      case "Home":
        return move(0);
      case "End":
        return move(list.length - 1);
      case "Escape":
        if (popover) {
          event.preventDefault();
          close();
        }
        return undefined;
      case "Tab":
        // As a popover, Tab closes the menu (APG) and goes on from the trigger. As a sheet it moves through the items
        // (in the tab order there, MenuItem) and the sheet's trap keeps it inside.
        if (popover) close();
        return undefined;
      default:
        return undefined;
    }
  };

  // `sheet`: the items join the tab order (an action sheet is a dialog of buttons; Tab stays inside it).
  const context = useMemo(() => ({ close, sheet: !popover }), [close, popover]);
  const list = (
    <div
      ref={menuRef}
      id={id}
      role="menu"
      aria-label={label}
      onKeyDown={onMenuKeyDown}
      {...(popover
        ? {
            popover: "auto",
            className: cx(
              "inset-auto m-0 max-h-[min(70dvh,480px)] min-w-56 max-w-80 overflow-y-auto rounded-input border border-outline-variant bg-surface-container-low p-0 py-2 text-on-surface shadow-floating",
              "-translate-y-1 opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-200 ease-out-cubic",
              "open:data-placed:translate-y-0 open:data-placed:opacity-100",
              className
            ),
          }
        : { className: cx("-mx-4 md:-mx-6", className) })}
    >
      {children}
    </div>
  );

  return (
    <MenuContext.Provider value={context}>
      {trigger(triggerProps)}
      {popover ? (
        list
      ) : (
        <Sheet open={open} onClose={() => setOpenAs(null)} title={label} initialFocus={ITEMS}>
          {list}
        </Sheet>
      )}
    </MenuContext.Provider>
  );
};

export default Menu;
