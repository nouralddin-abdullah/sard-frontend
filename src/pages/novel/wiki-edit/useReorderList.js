import { useCallback, useEffect, useRef, useState } from "react";
import useDragReorder from "../../work/edit/useDragReorder";
import { moveItem } from "../../work/studio/chapter-list.js";

const MOVE_KEYS = { ArrowUp: -1, ArrowDown: 1 };

/**
 * Reordering a list of rows three ways, as the work page's chapters (Phase 5A): dragging a row by its handle
 * (useDragReorder: mouse, pen and touch), the handle's arrow keys (Home and End jump), and each row's «لأعلى» and
 * «لأسفل» buttons. `order` is the ids in her order; `onOrderChange(next)` gets the new one. Each move is announced
 * (`moved(id, position, total)` gives the words), and the control she used keeps the focus as its row moves; at
 * either end the other move button takes it, as the one she pressed turns off.
 *
 * Returns { listRef, control(id, kind) (a ref callback for "handle", "up" and "down"), moveBy(id, step),
 * onHandleKeyDown(event, index), drag (start, styleOf, dragging), announcement }.
 */
const useReorderList = ({ order, onOrderChange, moved }) => {
  const listRef = useRef(null);
  const controls = useRef(new Map());
  const focusAfterMove = useRef(null);
  const [announcement, setAnnouncement] = useState("");

  const move = (from, to, kind) => {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return;
    const id = order[from];
    onOrderChange(moveItem(order, from, to));
    // At the top, «لأعلى» turns off: «لأسفل» takes the focus (and the other way round at the bottom).
    let focusKind = kind;
    if (kind === "up" && to === 0) focusKind = "down";
    if (kind === "down" && to === order.length - 1) focusKind = "up";
    focusAfterMove.current = { id, kind: focusKind };
    setAnnouncement(moved(id, to + 1, order.length));
  };

  // The control keeps the focus as its row moves (the row's element is moved in the list, which drops the focus).
  useEffect(() => {
    const target = focusAfterMove.current;
    if (!target) return;
    focusAfterMove.current = null;
    const element = controls.current.get(`${target.id}:${target.kind}`);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView?.({ block: "nearest" });
  }, [order]);

  const drag = useDragReorder({ listRef, onMove: (from, to) => move(from, to, "handle") });

  const control = useCallback(
    (id, kind) => (element) => {
      const key = `${id}:${kind}`;
      if (element) controls.current.set(key, element);
      else controls.current.delete(key);
    },
    []
  );

  const moveBy = (id, step) => {
    const from = order.indexOf(id);
    move(from, from + step, step < 0 ? "up" : "down");
  };

  const onHandleKeyDown = (event, index) => {
    let to = null;
    if (event.key in MOVE_KEYS) to = index + MOVE_KEYS[event.key];
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = order.length - 1;
    if (to === null) return;
    event.preventDefault();
    move(index, to, "handle");
  };

  return { listRef, control, moveBy, onHandleKeyDown, drag, announcement };
};

export default useReorderList;
