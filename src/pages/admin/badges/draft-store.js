// What was typed in a badge's form and not saved yet, kept for this tab (sessionStorage): going back, a reload or a press
// on a link loses nothing, and the form says so when it is opened again. A badge that changed on the server since is
// edited afresh.

const keyOf = (key) => `sard-badge-form:${key ?? ""}`;
// How many have it changes by itself, and changes nothing in the form.
const stampOf = (badge) => JSON.stringify(badge ?? null, (name, value) => (name === "members" ? undefined : value));

/** The form of the badge with this key (null: a new one) as it was left, or null. `badge` is it as it is stored now. */
export const readDraft = (key, badge) => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(keyOf(key)) ?? "null");
    return kept?.of === stampOf(badge) && Array.isArray(kept.draft?.levels) ? kept.draft : null;
  } catch {
    return null;
  }
};

export const keepDraft = (key, badge, draft) => {
  try {
    sessionStorage.setItem(keyOf(key), JSON.stringify({ of: stampOf(badge), draft }));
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
