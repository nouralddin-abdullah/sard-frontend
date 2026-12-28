// What was typed in a badge's form and not saved yet, kept for this tab (sessionStorage): going back, a reload, a press on a
// link or a session that ended loses nothing, and the form says so when it is opened again. With it is kept the badge the
// typing began from: whether it has changed on the server since is told by that when it is saved.

const keyOf = (key) => `sard-badge-form:${key ?? ""}`;

/** The form of the badge with this key (null: a new one) as it was left, { base, draft }, or null. */
export const readDraft = (key) => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(keyOf(key)) ?? "null");
    return Array.isArray(kept?.draft?.levels) ? { base: kept.base ?? null, draft: kept.draft } : null;
  } catch {
    return null;
  }
};

/** Keeps what is typed (`draft`) over the badge it began from (`base`, null for a new one). */
export const keepDraft = (key, base, draft) => {
  try {
    sessionStorage.setItem(keyOf(key), JSON.stringify({ base, draft }));
  } catch {
    // Storage is off or full: what is typed lives as long as the page.
  }
};

export const dropDraft = (key) => {
  try {
    sessionStorage.removeItem(keyOf(key));
  } catch {
    // Storage is off: nothing was kept.
  }
};
