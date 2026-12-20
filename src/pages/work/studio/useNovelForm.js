import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { FIELD_ORDER, changedFields, novelIssues, toggleGenre } from "./novel-form.js";

const ISSUE_KEYS = {
  title: { required: "titleRequired", short: "titleShort", long: "titleLong" },
  summary: { required: "summaryRequired", short: "summaryShort", long: "summaryLong" },
  genres: { required: "genresRequired", tooMany: "genresTooMany" },
  cover: { required: "coverRequired" },
};

/**
 * The state of the novel form shared by create and edit: the values, the rules checked on submit and then as she fixes
 * them (the settings' way), the API's refusals under their fields until she changes them, and «4 من 4» said when she
 * presses a fifth genre. `check()` returns whether the form can be sent and, when it can't, focuses the first field to
 * fix (`ids` from NovelForm's fieldIds). With `baseline` (editing: the saved details) only the fields that differ from
 * it are checked, as only they are sent.
 */
const useNovelForm = (initialValues, { coverRequired = false, hasCover = false, ids, baseline = null }) => {
  const { t } = useTranslation();
  const [values, setValues] = useState(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [genresFull, setGenresFull] = useState(false);

  const fields = baseline ? changedFields(values, baseline) : null;
  const issues = novelIssues(values, { coverRequired, hasCover, fields });
  const messageOf = (field) => {
    const issue = issues[field];
    return issue ? t(`studio.form.errors.${ISSUE_KEYS[field][issue]}`) : undefined;
  };
  const errors = {};
  for (const field of FIELD_ORDER) {
    const message = serverErrors[field] ?? (submitted ? messageOf(field) : undefined);
    if (message) errors[field] = message;
  }

  const clearServer = (fields) =>
    setServerErrors((current) => {
      if (!fields.some((field) => field in current)) return current;
      const next = { ...current };
      for (const field of fields) delete next[field];
      return next;
    });

  const change = (patch) => {
    if ("toggleGenre" in patch) {
      const id = patch.toggleGenre;
      const next = toggleGenre(values.genreIds, id);
      setGenresFull(next === values.genreIds && !values.genreIds.includes(id));
      setValues((current) => ({ ...current, genreIds: toggleGenre(current.genreIds, id) }));
      clearServer(["genres"]);
      return;
    }
    setValues((current) => ({ ...current, ...patch }));
    clearServer(Object.keys(patch));
  };

  const focusField = useCallback(
    (field) => {
      const element = ids?.[field] && document.getElementById(ids[field]);
      element?.focus();
      element?.scrollIntoView?.({ block: "center" });
    },
    [ids]
  );

  /** Whether the form may be sent; if not, the messages show and the first field to fix has the focus. */
  const check = () => {
    setSubmitted(true);
    setGenresFull(false);
    const first = FIELD_ORDER.find((field) => issues[field]);
    if (first) {
      // After React has drawn the messages (aria-invalid, aria-describedby), so the field is read with its error.
      requestAnimationFrame(() => focusField(first));
      return false;
    }
    return true;
  };

  /** Shows the API's refusals under their fields and focuses the first; returns whether any belonged to a field. */
  const showServerErrors = (fields) => {
    setServerErrors(fields);
    const first = FIELD_ORDER.find((field) => fields[field]);
    if (first) requestAnimationFrame(() => focusField(first));
    return Boolean(first);
  };

  const reset = (next) => {
    setValues(next);
    setSubmitted(false);
    setServerErrors({});
    setGenresFull(false);
  };

  /** New values without starting over (the saved novel read again: her unsaved changes stay, messages too). */
  const rebase = (next) => setValues(next);

  /** Drops the API's message under a field (the cover, once she picks another). */
  const clearError = (field) => clearServer([field]);

  return { values, change, errors, genresFull, check, showServerErrors, clearError, reset, rebase };
};

export default useNovelForm;
