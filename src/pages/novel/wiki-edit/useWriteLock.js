import { useCallback, useRef, useState } from "react";

/**
 * One write at a time on the whole editor: `run(key, action)` starts `action` (an async function around a mutateAsync)
 * unless a write is already running, and returns its promise (undefined when it was refused). The guard is a ref set
 * before the first await, so a double click, a second Enter or two buttons pressed in the same tick send one request;
 * `busy` (the running write's key, or null) is for the UI: that button's spinner, the others off.
 *
 * Why the whole page and not each button (useSingleFlight): the API's entry update writes back every row it read with
 * the entry (its articles, relationships and pictures, the related entries, the novel), so an article saved while the
 * details save is on its way could be undone by it. One write at a time keeps every write on what the last one left.
 */
const useWriteLock = () => {
  const running = useRef(null);
  const [busy, setBusy] = useState(null);

  const run = useCallback(async (key, action) => {
    if (running.current) return undefined;
    running.current = key;
    setBusy(key);
    try {
      return await action();
    } finally {
      running.current = null;
      setBusy(null);
    }
  }, []);

  return [run, busy];
};

export default useWriteLock;
