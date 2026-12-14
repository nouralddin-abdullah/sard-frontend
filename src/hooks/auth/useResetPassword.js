import { useMutation } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// POST /api/identity/reset-password { userId, token, newPassword } (from the emailed link's ?UserId=&token=). A refusal
// is 400 { code, message } with Identity's code and Arabic description (InvalidToken: the link expired or was used,
// PasswordTooShort…) or the validation problem; 429: too many tries.
const resetPassword = async ({ userId, token, newPassword }) => {
  const response = await fetch(`${BASE_URL}/api/identity/reset-password`, {
    method: "POST",
    body: JSON.stringify({ userId, token, newPassword }),
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const fallback =
      response.status === 429 ? i18n.t("auth.errors.tooManyRequests") : i18n.t("auth.changePassword.resetFailed");
    throw await apiErrorWithDetails(response, fallback);
  }

  return response.json().catch(() => ({}));
};

export const useResetPassword = () => {
  return useMutation({
    mutationKey: ["reset-password"],
    mutationFn: resetPassword,
  });
};
