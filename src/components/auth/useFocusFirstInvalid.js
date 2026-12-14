import { useEffect } from "react";

/**
 * After a submit that found something to fix (each one bumps `attempt`), focus goes to the first field marked
 * aria-invalid inside `form`, so she lands on it and hears its message (the app scrolls to it the same way).
 */
export const useFocusFirstInvalid = (form, attempt) => {
  useEffect(() => {
    if (!attempt) return;
    form.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [form, attempt]);
};
