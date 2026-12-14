import { useMutation } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// POST /api/identity/forget-password { email }: the same 200 whether an account uses the address or not (so it can't
// tell who has one); the email holds a link to /change-password?UserId=…&token=…, valid for a day. 429: too many
// emails asked for from this address.
const forgotPassword = async ({ email }) => {
  const response = await fetch(`${BASE_URL}/api/identity/forget-password`, {
    method: "POST",
    body: JSON.stringify({ email }),
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const fallback =
      response.status === 429 ? i18n.t("auth.errors.tooManyRequests") : i18n.t("auth.forgotPassword.sendFailed");
    throw await apiErrorWithDetails(response, fallback);
  }

  return response.json().catch(() => ({}));
};

export const useForgotPassword = () => {
  return useMutation({
    mutationKey: ["forgot-password"],
    mutationFn: forgotPassword,
  });
};
