// Where to take the reader after they sign in, for a page that sends them to sign in (or to Google) and wants them
// back, such as /delete-account. Kept for this tab only (sessionStorage, which survives the trip to Google) and for
// 15 minutes; only the paths listed here are ever followed.
const KEY = "sard-return-path";
const MAX_AGE_MS = 15 * 60 * 1000;
// The member pages a guest is asked to sign in for (the shell's sign-in state, src/ui/layout/GuestEmptyState.jsx), the
// writer studio, where the writer pages' «ابدأ الكتابة الآن» and the wiki guide's last call take a guest after she signs
// in (pages/writers, pages/wekipeida), a new novel's form, which sends a guest to sign in first
// (components/auth/protected-route.jsx), and the competition page, which asks a guest to sign in before she joins.
const ALLOWED = new Set([
  "/delete-account",
  "/notifications",
  "/settings",
  "/library",
  "/badges",
  "/dashboard/works",
  "/novel/create",
  "/contests/im-special",
]);
// And a novel's page in the studio, and a wiki entry's editor (protected-route.jsx sends a guest from them to sign in,
// and the editor a member whose session ended): only those exact shapes.
const GUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const WORK_PAGE = new RegExp(`^/dashboard/works/${GUID}/edit$`, "i");
const WIKI_EDITOR = new RegExp(`^/novel/${GUID}/wikipedia/${GUID}/edit$`, "i");
// And the admins' badges, whose form keeps what was typed when the session ends (pages/admin/badges): the list, a new one,
// one badge's form or its members.
const ROW_KEY = "[a-z0-9]+(?:-[a-z0-9]+)*";
const ADMIN_BADGES = new RegExp(`^/admin/badges(?:\\?(?:new=1|edit=${ROW_KEY}|members=${ROW_KEY}(?:&taken=1|&level=\\d{1,2})?(?:&page=\\d{1,6})?))?$`);
// The frames' shop at the frame a guest was about to buy, and the admins' page of them, as the badges'.
const FRAMES = new RegExp(`^/frames(?:\\?frame=${ROW_KEY})?$`);
const ADMIN_FRAMES = new RegExp(`^/admin/frames(?:\\?(?:new=1|edit=${ROW_KEY}))?$`);
const allowed = (path) =>
  ALLOWED.has(path) || (typeof path === "string" && [WORK_PAGE, WIKI_EDITOR, ADMIN_BADGES, FRAMES, ADMIN_FRAMES].some((shape) => shape.test(path)));

export const rememberReturnPath = (path) => {
  if (!allowed(path)) return;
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
    return saved && allowed(saved.path) && Date.now() - saved.at < MAX_AGE_MS ? saved.path : null;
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
