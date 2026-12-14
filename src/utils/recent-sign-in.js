// Whether this session's sign-in is recent enough for the actions an account without a password confirms by signing
// in again: deleting it (DELETE /api/User/me) and setting its first password (POST /api/User/set-password, #53). The
// API takes the session's own token for 10 minutes after the sign-in it came from; the site allows 9, so a minute is
// left for confirming. The web's Google sign-in is a redirect that hands the site the API's token, never a Google ID
// token, so a fresh sign-in is its only proof.

export const RECENT_SIGN_IN_SECONDS = 9 * 60;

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

/** Whether `token` comes from a sign-in less than RECENT_SIGN_IN_SECONDS ago (`now` in milliseconds). */
export const signedInRecently = (token, now = Date.now()) => {
  const iat = token ? tokenIssuedAt(token) : null;
  return iat !== null && now / 1000 - iat < RECENT_SIGN_IN_SECONDS;
};
