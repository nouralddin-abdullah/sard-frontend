import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// POST /api/User/set-password { newPassword } (#53): an account made with Google (my-profile's hasPassword: false) gets
// its first password; 204, every session stays signed in. The proof that it is her is a sign-in in the last 10 minutes
// (the web's Google sign-in gives the site no Google ID token to send instead). Refusals, in the order the API checks
// them, as { code, message } in Arabic: 429 TooManyRequests, 400 PasswordAlreadySet (update-password changes it), 400
// ValidationFailed (at least 8 characters), 403 ReauthenticationRequired (the sign-in is older than 10 minutes) or
// ReauthenticationFailed; 401 when the session ended. The error carries the code.
const setPassword = async ({ newPassword }) => {
  const token = Cookies.get(TOKEN_KEY);
  const response = await fetch(`${BASE_URL}/api/User/set-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ newPassword }),
  });

  if (!response.ok) {
    const fallback =
      response.status === 401
        ? i18n.t("account.sessionEnded")
        : response.status === 429
          ? i18n.t("auth.errors.tooManyRequests")
          : i18n.t("account.settings.password.setFailed");
    throw await apiErrorWithDetails(response, fallback);
  }
};

export const useSetPassword = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["set-password"],
    mutationFn: setPassword,
    // hasPassword is true from now on: the settings offer «تغيير كلمة المرور».
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });
};
