// What a failed Google sign-in says on /auth/error. The API's callback (IdentityController.GoogleCallback) redirects
// there with ?error= one of: Google's own OAuth error code, passed through (access_denied when she cancels or refuses,
// server_error, temporarily_unavailable, the *_required prompts, or a setup error such as redirect_uri_mismatch);
// no_code (Google came back without a code); auth_failed (exchanging the code or signing in failed, an unverified Google
// email included); account_suspended, which has its own text. Each becomes one of the Arabic reasons in
// account.failure.reasons; the raw value is never shown to the reader.

const REASONS = {
  access_denied: "cancelled",
  server_error: "unavailable",
  temporarily_unavailable: "unavailable",
  interaction_required: "interaction",
  login_required: "interaction",
  consent_required: "interaction",
  account_selection_required: "interaction",
  no_code: "incomplete",
  invalid_request: "setup",
  invalid_client: "setup",
  unauthorized_client: "setup",
  unsupported_response_type: "setup",
  invalid_scope: "setup",
  redirect_uri_mismatch: "setup",
  auth_failed: "failed",
};

/** The reason key for `error` (cancelled, unavailable, interaction, incomplete, setup, failed), or null for none. */
export const googleFailureReason = (error) => {
  const code = String(error ?? "")
    .trim()
    .toLowerCase();
  if (!code) return null;
  return Object.hasOwn(REASONS, code) ? REASONS[code] : "failed";
};
