/**
 * What was typed in an admins' form and not saved yet, kept for this tab (sessionStorage): going back, a reload, a press on
 * a link or a session that ended loses nothing, and the form says so when it is opened again. With it is kept what the
 * typing began from (`base`): whether that has changed on the server since is told by it when it is saved.
 *
 * `name` is the form's, `isDraft(draft)` whether what was found is one of its drafts.
 */
export const draftStore = (name, isDraft) => {
  const keyOf = (key) => `${name}:${key ?? ""}`;
  return {
    /** The form of the row with this key (null: a new one) as it was left, { base, draft }, or null. */
    readDraft: (key) => {
      try {
        const kept = JSON.parse(sessionStorage.getItem(keyOf(key)) ?? "null");
        return kept?.draft && isDraft(kept.draft) ? { base: kept.base ?? null, draft: kept.draft } : null;
      } catch {
        return null;
      }
    },
    /** Keeps what is typed (`draft`) over the row it began from (`base`, null for a new one). */
    keepDraft: (key, base, draft) => {
      try {
        sessionStorage.setItem(keyOf(key), JSON.stringify({ base, draft }));
      } catch {
        // Storage is off or full: what is typed lives as long as the page.
      }
    },
    dropDraft: (key) => {
      try {
        sessionStorage.removeItem(keyOf(key));
      } catch {
        // Storage is off: nothing was kept.
      }
    },
  };
};
