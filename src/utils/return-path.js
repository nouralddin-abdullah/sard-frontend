// Where to take the reader after they sign in, for a page that sends them to sign in (or to Google) and wants them
// back, such as /delete-account. Kept for this tab only (sessionStorage, which survives the trip to Google) and for
// 15 minutes; only the paths listed here are ever followed.
const KEY = "sard-return-path";
const MAX_AGE_MS = 15 * 60 * 1000;
// The member pages a guest is asked to sign in for (the shell's sign-in state, src/ui/layout/GuestEmptyState.jsx), the
// writer studio, where the writer pages' «ابدأ الكتابة الآن» and the wiki guide's last call take a guest after she signs
// in (pages/writers, pages/wekipeida), and the competition page, which asks a guest to sign in before she joins.
const ALLOWED = new Set([
  "/delete-account",
  "/notifications",
  "/settings",
  "/library",
  "/dashboard/works",
  "/contests/im-special",
]);

export const rememberReturnPath = (path) => {
  if (!ALLOWED.has(path)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // Storage is off: the reader lands on the home page instead.
  }
};

// The remembered path, kept: for a page that reads it while rendering (React may render twice), then takes it.
export const peekReturnPath = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return saved && ALLOWED.has(saved.path) && Date.now() - saved.at < MAX_AGE_MS ? saved.path : null;
  } catch {
    return null;
  }
};

// The remembered path (once: it is forgotten here), or null.
export const takeReturnPath = () => {
  const path = peekReturnPath();
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage is off: nothing was remembered.
  }
  return path;
};
