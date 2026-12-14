import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The picked cover of a form (`{ file, previewUrl, source }` from CoverPicker, or null), owned by the page: its preview
 * URL is freed when the cover is replaced or cleared and when the page goes, never when the picker unmounts (a switch of
 * tabs unmounts it while the cover still waits to be saved).
 */
const useCoverState = () => {
  const [cover, setCoverState] = useState(null);
  const current = useRef(null);

  const setCover = useCallback((next) => {
    const previous = current.current;
    current.current = next;
    setCoverState(next);
    if (previous?.previewUrl && previous.previewUrl !== next?.previewUrl) URL.revokeObjectURL(previous.previewUrl);
  }, []);

  useEffect(
    () => () => {
      if (current.current?.previewUrl) URL.revokeObjectURL(current.current.previewUrl);
      current.current = null;
    },
    []
  );

  /** The cover as it is now (a save that finishes later checks it is still the one it sent). */
  const currentCover = useCallback(() => current.current, []);

  return [cover, setCover, currentCover];
};

export default useCoverState;
