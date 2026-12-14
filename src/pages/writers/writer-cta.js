import { LOGIN_PATH, REGISTER_PATH, STUDIO_PATH } from "../../ui/layout/nav.js";

// Where the writer pages' «ابدأ الكتابة الآن» goes (/authorsbenefits, /earnings). Plain data, so the unit tests read
// the same rule as the button.

/** The page a new writer starts on: «استوديو الكتابة», whose empty state starts her first novel. */
export const WRITER_START_PATH = STUDIO_PATH;

/**
 * The button's target: the studio for a member, and also while a stored token is still being checked (most are valid;
 * the studio handles one that isn't); sign-up for a guest, with the studio as the path she comes back to once signed
 * in (utils/return-path). The guest's «سجّل الدخول» link comes back the same way.
 */
export const writerCtaTarget = ({ hasToken = false, member = false, loading = false } = {}) =>
  member || (hasToken && loading)
    ? { href: WRITER_START_PATH, returnTo: null, guest: false }
    : { href: REGISTER_PATH, returnTo: WRITER_START_PATH, guest: true };

/** The guest's sign-in link under the button. */
export const WRITER_LOGIN_PATH = LOGIN_PATH;
