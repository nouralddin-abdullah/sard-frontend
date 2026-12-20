import { useCallback, useRef, useState } from "react";

/**
 * One press, one request: `run(action)` starts `action` (an async function, usually a mutateAsync) unless one is
 * already running, and returns its promise (undefined when it was refused). The guard is a ref, set before the first
 * await, so a double click or a second Enter in the same tick can't send twice; TanStack's isPending (and a disabled
 * button) arrive a render later. `busy` is for the UI: the button's spinner, the dialog that mustn't close.
 *
 *   const [save, saving] = useSingleFlight();
 *   <Button loading={saving} onClick={() => save(() => update.mutateAsync(body))}>حفظ</Button>
 */
const useSingleFlight = () => {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action) => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    try {
      return await action();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return [run, busy];
};

export default useSingleFlight;
