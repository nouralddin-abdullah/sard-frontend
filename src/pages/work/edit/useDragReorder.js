import { useCallback, useEffect, useRef, useState } from "react";

// How close to the screen's top or bottom edge a dragged row starts scrolling the page, and how fast at most.
const EDGE = 96;
const MAX_SPEED = 18;

/**
 * Dragging a row of a vertical list by its handle, with pointer events (mouse, pen and touch alike; the handle has
 * touch-action: none so a finger drags instead of scrolling). The row follows the pointer; the rows it passes slide
 * aside to show where it will land; letting go calls `onMove(from, to)`. Near the screen's top or bottom edge the page
 * scrolls. The keyboard way is the handle's arrows (the page's own onKeyDown), not this hook.
 *
 * `listRef` is the list whose element children are the rows, in order. Returns `start(event, index)` for the handle's
 * onPointerDown, `styleOf(index)` for each row, and `dragging` (the index lifted, or null).
 */
const useDragReorder = ({ listRef, onMove }) => {
  const [drag, setDrag] = useState(null); // { from, to, dy }
  const session = useRef(null);
  const onMoveRef = useRef(onMove);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const update = useCallback(() => {
    const current = session.current;
    if (!current) return;
    const dy = current.pointerY - current.startY + (window.scrollY - current.startScroll);
    const { rows, from } = current;
    const center = rows[from].top + rows[from].height / 2 + dy;
    let to = from;
    for (let index = from + 1; index < rows.length; index += 1) {
      if (center > rows[index].top + rows[index].height / 2) to = index;
    }
    for (let index = from - 1; index >= 0; index -= 1) {
      if (center < rows[index].top + rows[index].height / 2) to = index;
    }
    current.to = to;
    setDrag({ from, to, dy, shift: rows[from].height });
  }, []);

  const stop = useCallback((commit) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    cancelAnimationFrame(current.frame);
    current.cleanup();
    setDrag(null);
    if (commit && current.to !== current.from) onMoveRef.current(current.from, current.to);
  }, []);

  const start = useCallback(
    (event, index) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const list = listRef.current;
      if (!list || session.current) return;
      event.preventDefault();
      const handle = event.currentTarget;
      handle.focus({ preventScroll: true });
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        // Not capturable (a synthetic event): the moves still reach the handle while the pointer is over it.
      }
      // Where every row is, in page coordinates, when the drag starts.
      const rows = [...list.children].map((row) => {
        const box = row.getBoundingClientRect();
        return { top: box.top + window.scrollY, height: box.height };
      });
      const onPointerMove = (moveEvent) => {
        if (!session.current) return;
        session.current.pointerY = moveEvent.clientY;
        update();
      };
      const onPointerUp = () => stop(true);
      const onPointerCancel = () => stop(false);
      const onKeyDown = (keyEvent) => {
        if (keyEvent.key === "Escape") {
          keyEvent.preventDefault();
          stop(false);
        }
      };
      handle.addEventListener("pointermove", onPointerMove);
      handle.addEventListener("pointerup", onPointerUp);
      handle.addEventListener("pointercancel", onPointerCancel);
      handle.addEventListener("lostpointercapture", onPointerUp);
      window.addEventListener("keydown", onKeyDown, true);
      session.current = {
        from: index,
        to: index,
        rows,
        startY: event.clientY,
        pointerY: event.clientY,
        startScroll: window.scrollY,
        frame: 0,
        cleanup: () => {
          handle.removeEventListener("pointermove", onPointerMove);
          handle.removeEventListener("pointerup", onPointerUp);
          handle.removeEventListener("pointercancel", onPointerCancel);
          handle.removeEventListener("lostpointercapture", onPointerUp);
          window.removeEventListener("keydown", onKeyDown, true);
        },
      };
      // Scroll the page while the pointer is held near the top or bottom of the screen.
      const scroll = () => {
        const current = session.current;
        if (!current) return;
        const y = current.pointerY;
        let speed = 0;
        if (y < EDGE) speed = -Math.ceil(((EDGE - y) / EDGE) * MAX_SPEED);
        else if (y > window.innerHeight - EDGE) speed = Math.ceil(((y - (window.innerHeight - EDGE)) / EDGE) * MAX_SPEED);
        if (speed !== 0) {
          window.scrollBy(0, speed);
          update();
        }
        current.frame = requestAnimationFrame(scroll);
      };
      session.current.frame = requestAnimationFrame(scroll);
      setDrag({ from: index, to: index, dy: 0, shift: rows[index].height });
    },
    [listRef, stop, update]
  );

  // A drag never outlives the list.
  useEffect(() => () => stop(false), [stop]);

  const styleOf = useCallback(
    (index) => {
      if (!drag) return undefined;
      const { from, to, dy, shift } = drag;
      if (index === from) return { transform: `translateY(${dy}px)` };
      if (from < to && index > from && index <= to) return { transform: `translateY(${-shift}px)` };
      if (to < from && index >= to && index < from) return { transform: `translateY(${shift}px)` };
      return { transform: "translateY(0)" };
    },
    [drag]
  );

  return { start, styleOf, dragging: drag ? drag.from : null };
};

export default useDragReorder;
