import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import ConfirmDialog from "../../../ui/ConfirmDialog";

// The history entry this hook adds while there are unsaved changes: the same address, marked, so Back lands on it
// first and the page can ask instead of leaving.
const MARK = "sardLeaveGuard";
const marked = () => Boolean(window.history.state?.[MARK]);
const pushMark = () => window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, "");

/**
 * Asks before leaving a page with unsaved changes (the app asks too: «تجاهل التعديلات؟»). The site runs on
 * BrowserRouter, which has no navigation blocker, so while `dirty`:
 *
 * - a link inside the site (the studio header, the breadcrumbs, a chapter row, the account menu) is held, and the
 *   dialog asks; «تجاهل» follows it, «متابعة التعديل» stays;
 * - Back is held the same way: an entry with the same address is pushed while she has changes, so Back leaves it for
 *   the page's own entry and the dialog asks (staying pushes it again; leaving goes back past both);
 * - reloading, closing the tab or leaving the site gets the browser's own prompt (beforeunload).
 *
 * Clean again (saved, or her changes undone), the extra entry goes, so Back leaves at once; dirty again, it comes
 * back, as many times as she saves and edits. The listeners live as long as the page and read `dirty` when an event
 * comes; the pops this hook makes itself (taking its entry away) are counted, so each is told from her Back by its own
 * count, never by a flag that could outlive it.
 *
 * `release()` lets the page leave by itself without asking. `replaceWith(to, options)` leaves for `to` in place of this
 * page in the history (its marked entry and its own): a new novel's page replaces the form that created it, so Back
 * from the new novel doesn't open an empty form. `renameTo(to)` changes the page's own address without leaving it and
 * keeps the guard: a new chapter, once created, is at its own address (its entries now hold `to`; the marked one comes
 * back if she still has changes). Render `dialog`.
 */
const useLeaveGuard = (dirty) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const dirtyRef = useRef(dirty);
  const released = useRef(false);
  // Pops this hook caused (history.back() to take its entry away) that haven't arrived yet.
  const ownPops = useRef(0);
  // renameTo's address, put in place of the page's own entry once the pops have arrived.
  const pendingRename = useRef(null);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // The marked entry follows `dirty`: added when she starts changing something, taken away when it is clean again.
  useEffect(() => {
    dirtyRef.current = dirty;
    if (released.current) return;
    if (dirty && !marked()) pushMark();
    else if (!dirty && marked() && ownPops.current === 0) {
      ownPops.current += 1;
      window.history.back();
    }
  }, [dirty]);

  // One set of listeners for the page's life.
  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (released.current || !dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const onClick = (event) => {
      if (released.current || !dirtyRef.current) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      // Another site: the browser asks (beforeunload). The same page (a #section): nothing is lost.
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ to: `${url.pathname}${url.search}${url.hash}` });
    };

    const onPopState = () => {
      if (ownPops.current > 0) {
        // The pop that took the marked entry away. If she changed something again meanwhile, it comes back.
        ownPops.current -= 1;
        if (ownPops.current === 0 && pendingRename.current !== null) {
          // On the page's own entry now: it takes the new address (renameTo).
          const to = pendingRename.current;
          pendingRename.current = null;
          navigateRef.current(to, { replace: true });
        }
        if (!released.current && dirtyRef.current && !marked()) pushMark();
        return;
      }
      if (released.current || marked()) return;
      if (!dirtyRef.current) return;
      // Back took her off the marked entry onto the page's own: put it back and ask.
      pushMark();
      setPending({ back: true });
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const release = useCallback(() => {
    released.current = true;
  }, []);

  const renameTo = useCallback(
    (to) => {
      if (released.current || (ownPops.current === 0 && !marked())) {
        navigate(to, { replace: true });
        return;
      }
      // A pop is on its way, or the marked entry is on top: the page's own entry is renamed once it is current again
      // (the hook's popstate handler), and the mark put back if she still has changes.
      pendingRename.current = to;
      if (ownPops.current === 0) {
        ownPops.current += 1;
        window.history.back();
      }
    },
    [navigate]
  );

  const replaceWith = useCallback(
    (to, options = {}) => {
      released.current = true;
      if (!marked()) {
        navigate(to, { ...options, replace: true });
        return;
      }
      // Off the marked entry first, then the page's own entry is replaced.
      const onPop = () => {
        window.removeEventListener("popstate", onPop);
        navigate(to, { ...options, replace: true });
      };
      window.addEventListener("popstate", onPop);
      window.history.back();
    },
    [navigate]
  );

  const leave = () => {
    const target = pending;
    released.current = true;
    setPending(null);
    if (!target) return;
    // Past the marked entry and the page's own.
    if (target.back) window.history.go(marked() ? -2 : -1);
    else navigate(target.to, { replace: marked() });
  };

  const dialog = (
    <ConfirmDialog
      open={Boolean(pending)}
      onClose={() => setPending(null)}
      onConfirm={leave}
      destructive
      title={t("studio.leave.title")}
      message={t("studio.leave.message")}
      confirmLabel={t("studio.leave.confirm")}
      cancelLabel={t("studio.leave.stay")}
    />
  );

  return { dialog, release, replaceWith, renameTo };
};

export default useLeaveGuard;
