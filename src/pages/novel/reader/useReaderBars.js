import { useCallback, useEffect, useRef, useState } from "react";

// How far the page must move in one direction before the bars react (small jitters of a finger or a trackpad don't).
const THRESHOLD = 12;

/**
 * Whether the reader's top and bottom bars are on screen (docs/design/web-design-system.md §12 «Reader», the app's
 * tap-to-toggle): they slide away as she scrolls down into the text and come back when she scrolls up, reaches the
 * top or the end, taps the page (`toggle`), or moves through the page with the keyboard (Tab). In focus mode (D5) they
 * stay away until a tap or Escape brings them; scrolling up or reaching the end doesn't. While `paused` (a sheet or a
 * panel is open) nothing changes them. The bars hide by sliding (CSS); the text under them never moves.
 */
const useReaderBars = ({ focusMode, paused, barsRef }) => {
  const [visible, setVisible] = useState(!focusMode);
  const focusRef = useRef(focusMode);
  const pausedRef = useRef(paused);

  // Focus mode on: the bars go; off: they come back. Turned on from the settings, it waits until they close (the
  // settings popover hangs from the top bar, which must not slide away under it).
  const [lastFocus, setLastFocus] = useState(focusMode);
  if (lastFocus !== focusMode && !paused) {
    setLastFocus(focusMode);
    setVisible(!focusMode);
  }

  useEffect(() => {
    focusRef.current = focusMode;
    pausedRef.current = paused;
  }, [focusMode, paused]);

  useEffect(() => {
    // Where the page starts is read in the next frame, where the browser lays the page out anyway. Read here, right
    // after the chapter is committed, it would force the first layout of the whole text into React's task (measured:
    // one 237 ms task at 4x CPU instead of two shorter ones).
    let last = 0;
    let frame = requestAnimationFrame(() => {
      frame = 0;
      last = window.scrollY;
    });
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const delta = y - last;
        if (pausedRef.current) {
          last = y;
          return;
        }
        const end = document.documentElement.scrollHeight - window.innerHeight;
        // A keyboard user moving inside a bar keeps it.
        const focusInBars = barsRef?.current?.some?.((bar) => bar?.contains(document.activeElement));
        if (y <= 4) {
          if (!focusRef.current) setVisible(true);
          last = y;
        } else if (end > 0 && y >= end - 4 && delta > 0) {
          if (!focusRef.current) setVisible(true);
          last = y;
        } else if (delta > THRESHOLD) {
          if (!focusInBars) setVisible(false);
          last = y;
        } else if (delta < -THRESHOLD) {
          if (!focusRef.current) setVisible(true);
          last = y;
        }
      });
    };
    // Tab: the keyboard is moving through the page, and the bars hold its first and last stops.
    const onKeyDown = (event) => {
      if (event.key === "Tab") setVisible(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      cancelAnimationFrame(frame);
    };
  }, [barsRef]);

  const toggle = useCallback(() => setVisible((value) => !value), []);
  const show = useCallback(() => setVisible(true), []);

  return { visible, toggle, show };
};

export default useReaderBars;
