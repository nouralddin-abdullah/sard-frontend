import { useEffect, useRef } from "react";

// The key of the reader's own history state. Its value says which sheet was open: { name, paragraphId }.
const MARK = "sardReaderPanel";
const markOf = () => window.history.state?.[MARK] ?? null;

/**
 * Back closes what is open over the chapter instead of leaving it (a phone's back gesture or button, the browser's
 * Back), as the old reader meant to. While a sheet is open the reader adds one history entry: the same address, the
 * router's own state (so the router stays where it is and nothing is fetched again) and which sheet it is. Back takes
 * the entry off and closes the sheets; a sheet closed any other way (×, Escape, the backdrop, an action) takes it off
 * itself. Coming back onto such an entry (Back from a page a link in the sheet opened, Forward, a reload) opens that
 * sheet again, as an app returns to it. Chrome on Android also closes a modal <dialog> on Back by itself
 * (CloseWatcher): that close takes the entry off like any other.
 *
 * `panel`: what is open, { name, paragraphId? } (one entry for all of it), or null. `closeAll()` closes everything,
 * `reopen(panel)` opens what an entry says (the sheets it can: the chapter list, the settings, the comments).
 */
const useBackClosesPanels = (panel, closeAll, reopen) => {
  const latest = useRef({ closeAll, reopen, panel });
  useEffect(() => {
    latest.current = { closeAll, reopen, panel };
  });
  // The entry on top is this view's (it added it, or arrived on it).
  const ours = useRef(false);
  // Arrived on an entry and asked for its sheet: until the sheet is open, its being closed means nothing.
  const arriving = useRef(false);
  // history.back() was asked to take the entry off; its popstate is on its way.
  const leaving = useRef(false);

  const push = (value) => {
    window.history.pushState({ ...(window.history.state ?? {}), [MARK]: value }, "");
    ours.current = true;
  };
  const arrive = (mark) => {
    ours.current = true;
    arriving.current = true;
    latest.current.reopen(mark);
  };

  // Opened onto an entry with a sheet (a reload, or Back from a page that a link in the sheet opened).
  useEffect(() => {
    const mark = markOf();
    if (mark) arrive(mark);
  }, []);

  // Going back and forth between the chapter's entry and a sheet's must not scroll the page: with the browser's
  // automatic restoration, taking a sheet's entry off would scroll back to where the page was when the sheet opened (a
  // paragraph a link scrolled to afterwards jumps away). The setting belongs to the current entry, and entries pushed
  // from it take it: on the chapter's entries it changes nothing else (a new chapter's page starts at the top anyway,
  // ScrollToTop), and the page the reader leaves to gets the browser's own back when the reader closes.
  useEffect(() => {
    if (!("scrollRestoration" in window.history)) return undefined;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (leaving.current) {
        // The entry this view took off. Something opened in the meantime: it gets its own.
        leaving.current = false;
        const wanted = latest.current.panel;
        if (wanted) push({ name: wanted.name, paragraphId: wanted.paragraphId ?? null });
        return;
      }
      const mark = markOf();
      if (mark) {
        arrive(mark); // Forward onto a sheet's entry
      } else if (ours.current) {
        // Back: the sheet's entry is gone.
        ours.current = false;
        arriving.current = false;
        latest.current.closeAll();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const name = panel?.name ?? null;
  const paragraphId = panel?.paragraphId ?? null;
  useEffect(() => {
    if (leaving.current) return; // settled when its popstate comes
    if (name) {
      arriving.current = false;
      const value = { name, paragraphId };
      if (ours.current && markOf()) window.history.replaceState({ ...window.history.state, [MARK]: value }, "");
      else push(value);
    } else if (ours.current && !arriving.current) {
      ours.current = false;
      if (markOf()) {
        leaving.current = true;
        window.history.back();
      }
    }
  }, [name, paragraphId]);
};

export default useBackClosesPanels;
