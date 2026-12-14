import { useMutation } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// POST /api/identity/Login { loginCardinality (an email or a user name), password } → { accessToken }. A refusal is
// { code, message } with an Arabic message, which the error carries with its code: 403 InvalidCredentials, 403
// AccountSuspended (until when, or for good), 429 TooManySignInAttempts (locked for a while after repeated wrong
// passwords) or the rate limiter's 429.
const login = async ({ loginCardinality, password }) => {
  const response = await fetch(`${BASE_URL}/api/identity/Login`, {
    method: "POST",
    body: JSON.stringify({ loginCardinality, password }),
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const fallback =
      response.status === 429
        ? i18n.t("auth.errors.tooManyRequests")
        : response.status === 403
          ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
          : i18n.t("account.login.failed");
    throw await apiErrorWithDetails(response, fallback);
  }

  const data = await response.json().catch(() => null);
  if (!data?.accessToken) throw new Error(i18n.t("account.login.failed"));
  return data.accessToken;
};

export const useLogin = () => {
  return useMutation({
    mutationKey: ["login"],
    mutationFn: login,
  });
};
