import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEY, loadSettings, normalizeSettings, saveSettings } from "./reader-settings";

const storage = () => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null; // Blocked site data: the defaults, and changes hold until the page is left.
  }
};

/**
 * The reader's settings (docs/design/web-design-system.md §6): read once (the old reader's keys are migrated and deleted
 * on the first visit, reader-settings.js), saved on every change, and kept in step with other tabs. `update(partial)`
 * merges a change: update({ size: 21 }), update({ custom: { page, ink } }).
 */
const useReaderSettings = () => {
  const [settings, setSettings] = useState(() => loadSettings(storage()));

  const update = useCallback((partial) => {
    setSettings((current) => {
      const next = normalizeSettings({
        ...current,
        ...partial,
        custom: { ...current.custom, ...(partial?.custom ?? {}) },
      });
      saveSettings(storage(), next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === STORAGE_KEY || event.key === null) setSettings(loadSettings(storage()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return [settings, update];
};

export default useReaderSettings;
