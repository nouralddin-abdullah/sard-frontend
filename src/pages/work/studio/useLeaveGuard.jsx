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
 * Clean again (saved, or her changes undone), the extra entry goes, so Back leaves at once. `release()` lets the page
 * leave by itself without asking (a new novel opens its page once created). Render `dialog`.
 */
const useLeaveGuard = (dirty) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null);
  const released = useRef(false);
  const ignorePop = useRef(false);

  useEffect(() => {
    if (!dirty || released.current) return undefined;

    const onBeforeUnload = (event) => {
      if (released.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const onClick = (event) => {
      if (released.current || event.defaultPrevented || event.button !== 0) return;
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
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      if (released.current || marked()) return;
      // Back took her off the marked entry onto the page's own: put it back and ask.
      pushMark();
      setPending({ back: true });
    };

    if (!marked()) pushMark();
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      // Clean again while still on the page: the marked entry goes, so Back leaves at once. (Leaving the page, the
      // entry was already replaced or left behind: history.state is the next page's.)
      if (!released.current && marked()) {
        ignorePop.current = true;
        window.history.back();
      }
    };
  }, [dirty]);

  const release = useCallback(() => {
    released.current = true;
  }, []);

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

  return { dialog, release };
};

export default useLeaveGuard;
