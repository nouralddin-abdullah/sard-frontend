import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import IconButton from "./IconButton";

const FIELDS = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';
const TABBABLE =
  'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

const visible = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
// What Tab reaches: shown, and in the tab order (a menu's items, tabindex -1, are moved between with the arrows).
const tabbable = (element) => element.tabIndex >= 0 && visible(element);

/** Closes the dialog; without close() (the fallback above) it drops `open` and sends the close event itself. */
const closeDialog = (element) => {
  if (!element?.hasAttribute("open")) return;
  if (typeof element.close === "function") element.close();
  else {
    element.removeAttribute("open");
    element.dispatchEvent(new Event("close"));
  }
};

/**
 * The one sheet and dialog (docs/design/web-design-system.md §11.9), on a native <dialog> opened with showModal(), so
 * the page behind is inert and the dialog lives in the top layer. The CSS is theme.css block 8: a bottom sheet below
 * 768 (drag handle, 56-tall header, scrolling body, pinned footer with full-width buttons), a centered dialog from 768
 * (`size` sm 480, md 560, lg 720; footer buttons inline at the end, the primary last). `centered` keeps it a dialog at
 * every width (ConfirmDialog).
 *
 * Behaviour: Escape and × close it, neither while `dismissible` is false (a save on its way: the × is shown off, so a
 * closed sheet never hides the save's outcome or loses what was typed); a backdrop click closes it unless
 * `closeOnBackdrop` is false (a form with unsaved input, a confirm). Focus goes to `initialFocus` (a selector), else the
 * first field, else the title; Tab stays inside (it skips what is out of the tab order); on close focus returns to what
 * had it before, or to what `returnFocusTo` gives (a function called on close, returning an element or null): for an
 * action that takes away what opened the sheet (a deleted post's «⋮», a cancelled request's button), so that focus
 * goes somewhere sensible instead of to <body>. The page behind doesn't scroll (html:has() in theme.css). Without
 * showModal() it opens as a plain dialog.
 *
 * `drawer` ("start" or "end"): from 1024 a full-height drawer on that inline edge (the reader's chapter list, 360, and
 * its comments, 420; §11.9), sliding in from it; a bottom sheet below 1024. `scrim="clear"` leaves the page behind
 * visible (the reader's settings, which change the page while she watches) and floats the sheet on a shadow instead.
 * `readerTheme` gives the sheet a reader page theme of its own (data-reader-theme), instead of the one around it.
 *
 *   <Sheet open={open} onClose={() => setOpen(false)} title="إضافة إلى قائمة" footer={<Button fullWidth>حفظ</Button>}>…</Sheet>
 */
const Sheet = ({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  centered = false,
  closeOnBackdrop = true,
  dismissible = true,
  showClose = true,
  initialFocus,
  returnFocusTo,
  role,
  describedBy,
  drawer,
  scrim,
  readerTheme,
  className,
  bodyClassName,
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const dialog = useRef(null);
  const heading = useRef(null);
  const returnFocus = useRef(null);
  const pressedBackdrop = useRef(false);
  const isOpen = useRef(open);
  const onCloseRef = useRef(onClose);
  const returnFocusToRef = useRef(returnFocusTo);

  useEffect(() => {
    onCloseRef.current = onClose;
    returnFocusToRef.current = returnFocusTo;
  }, [onClose, returnFocusTo]);

  useEffect(() => {
    isOpen.current = open;
    const element = dialog.current;
    if (!element) return;
    if (open && !element.hasAttribute("open")) {
      returnFocus.current = document.activeElement;
      const target =
        (initialFocus && element.querySelector(initialFocus)) ||
        element.querySelector(`[data-sheet-body] :is(${FIELDS})`) ||
        heading.current;
      // showModal() focuses the element with `autofocus`: mark the target so focus lands there directly (and the
      // close button's tooltip never flashes), then call focus() too for browsers that pick otherwise.
      target?.setAttribute("autofocus", "");
      // Without showModal (very old browsers) it opens as a plain dialog: not modal, but shown, closable and focused.
      if (typeof element.showModal === "function") element.showModal();
      else element.setAttribute("open", "");
      target?.removeAttribute("autofocus");
      target?.focus();
    } else if (!open && element.hasAttribute("open")) {
      closeDialog(element);
    }
  }, [open, initialFocus]);

  // The dialog closed (Escape, ×, backdrop, or `open` turned false): give focus back, and tell the owner unless it
  // asked for the close itself. React passes a nested dialog's close up its tree (a menu's action sheet inside this
  // sheet, the reader's comments): only this dialog's own close counts.
  const onNativeClose = (event) => {
    if (event && event.target !== event.currentTarget) return;
    const chosen = returnFocusToRef.current?.();
    const target = chosen?.isConnected ? chosen : returnFocus.current;
    returnFocus.current = null;
    if (target?.isConnected && typeof target.focus === "function") target.focus();
    if (isOpen.current) {
      isOpen.current = false;
      onCloseRef.current?.();
    }
  };

  const close = () => closeDialog(dialog.current);

  // A modal dialog makes the page inert, but Tab can still leave it for the browser's own UI: keep it inside.
  const onKeyDown = (event) => {
    if (event.key !== "Tab") return;
    // A dialog opened inside this one (a menu's action sheet) keeps Tab to itself.
    if (event.target?.closest?.("dialog") !== dialog.current) return;
    const items = [...dialog.current.querySelectorAll(TABBABLE)].filter(tabbable);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const index = items.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0) {
      event.preventDefault();
      items[items.length - 1].focus();
    } else if (!event.shiftKey && (index === -1 || index === items.length - 1)) {
      event.preventDefault();
      items[0].focus();
    }
  };

  return (
    <dialog
      ref={dialog}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      data-size={size === "md" ? undefined : size}
      data-centered={centered ? "" : undefined}
      data-drawer={drawer || undefined}
      data-scrim={scrim || undefined}
      data-reader-theme={readerTheme || undefined}
      onClose={onNativeClose}
      // Escape fires `cancel`; a dialog that must stay open for now (a confirm while its action runs) ignores it.
      onCancel={(event) => {
        if (event.target === event.currentTarget && !dismissible) event.preventDefault();
      }}
      onKeyDown={onKeyDown}
      // Only a press that starts and ends on the backdrop closes it (a drag out of a field must not).
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (closeOnBackdrop && pressedBackdrop.current && event.target === event.currentTarget) close();
        pressedBackdrop.current = false;
      }}
      className={cx("sard-sheet", className)}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {!centered && (
          <span
            aria-hidden="true"
            className={cx("mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-outline", drawer ? "lg:hidden" : "md:hidden")}
          />
        )}
        <div
          className={cx(
            // Over the body, for one whose picture starts beside the × (bodyClassName with a negative margin).
            "relative z-10 flex shrink-0 items-center gap-2",
            centered ? "px-6 pt-6 pb-2" : "min-h-14 ps-4 pe-1 md:min-h-0 md:ps-6 md:pe-3 md:pt-4 md:pb-1"
          )}
        >
          <h2
            ref={heading}
            id={titleId}
            tabIndex={-1}
            className={cx(
              "min-w-0 flex-1 break-words text-on-surface outline-hidden",
              centered ? "text-title-lg" : "py-3 text-title-md md:text-title-lg"
            )}
          >
            {title}
          </h2>
          {showClose && <IconButton icon={X} label={t("ui.close")} onClick={close} disabled={!dismissible} />}
        </div>
        <div
          data-sheet-body=""
          className={cx(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain",
            centered ? "px-6" : "px-4 md:px-6",
            // A bottom sheet without a footer keeps its last row above the home indicator (viewport-fit=cover).
            footer ? "pb-2" : centered ? "pb-6" : "pb-[calc(16px+env(safe-area-inset-bottom))] md:pb-6",
            bodyClassName
          )}
        >
          {children}
        </div>
        {footer && (
          <div
            className={cx(
              "flex shrink-0 gap-2",
              centered
                ? "flex-row flex-wrap justify-end px-6 pt-4 pb-6"
                : "flex-col p-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:flex-row md:justify-end md:px-6 md:pt-4 md:pb-6 [&>*]:w-full md:[&>*]:w-auto"
            )}
          >
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
};

export default Sheet;
