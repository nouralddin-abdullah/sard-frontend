// Whether this session's sign-in is recent enough for the actions an account without a password confirms by signing
// in again: deleting it (DELETE /api/User/me) and setting its first password (POST /api/User/set-password, #53). The
// API takes the session's own token for 10 minutes after the sign-in it came from (its "iat"); the site allows 9, so a
// minute is left for confirming. The web's Google sign-in is a redirect that hands the site the API's token, never a
// Google ID token, so a fresh sign-in is its only proof.
//
// The 9 minutes are measured on the browser's own clock, from when it received the token (rememberSignIn, where a
// sign-in stores its token: /auth/success, the sign-in and sign-up forms). Comparing the browser's clock with the
// server's iat would fail on a device whose clock is set fast (a fresh token looks old, and the page asks for Google
// again and again) or slow. Only a token this browser didn't receive itself falls back to iat. Either way the API has
// the last word: a ReauthenticationRequired answer shows the re-sign-in step.

export const RECENT_SIGN_IN_SECONDS = 9 * 60;

const KEY = "sard-signed-in-at";

/** When the access token was issued (its "iat", in seconds), read from the token itself; null if it can't be read. */
export const tokenIssuedAt = (token) => {
  try {
    const payload = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), "=");
    const iat = Number(JSON.parse(atob(padded)).iat);
    return Number.isFinite(iat) ? iat : null;
  } catch {
    return null;
  }
};

/** Notes that this browser received `token` now (`now` in milliseconds, on its own clock). */
export const rememberSignIn = (token, now = Date.now()) => {
  const iat = tokenIssuedAt(token);
  if (iat === null) return;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ iat, receivedAt: now }));
  } catch {
    // Storage is off: the token's iat is used instead.
  }
};

/** What rememberSignIn noted ({ iat, receivedAt }), or null. */
export const readSignIn = () => {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
    return saved && Number.isFinite(saved.iat) && Number.isFinite(saved.receivedAt) ? saved : null;
  } catch {
    return null;
  }
};

/**
 * Whether `token` comes from a sign-in less than RECENT_SIGN_IN_SECONDS ago (`now` in milliseconds): on the browser's
 * clock since it received this token (`saved`, from readSignIn), else on the token's iat.
 */
export const signedInRecently = (token, now = Date.now(), saved = readSignIn()) => {
  const iat = token ? tokenIssuedAt(token) : null;
  if (iat === null) return false;
  if (saved && saved.iat === iat) return now - saved.receivedAt < RECENT_SIGN_IN_SECONDS * 1000;
  return now / 1000 - iat < RECENT_SIGN_IN_SECONDS;
};
