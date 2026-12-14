import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import i18n from "../../i18n";
import { apiErrorWithDetails, arabicMessage } from "../../utils/api-error";

// POST /api/identity/Register (multipart: Username, Email, DisplayName, Password) → { result: { success }, accessToken }.
// A refused sign-up is 400 with { result: { success: false, code, message }, code, message, errors: [{ code,
// description }] } (every problem Identity found, such as DuplicateUserName and DuplicateEmail, in Arabic), or ASP.NET's
// validation problem; the error carries them (details) so the form can put each under its field. 429: too many tries.
export const useRegister = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["register"],
    mutationFn: async (formData) => {
      const response = await fetch(`${BASE_URL}/api/identity/Register`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const fallback =
          response.status === 429 ? i18n.t("auth.errors.tooManyRequests") : i18n.t("account.register.failed");
        throw await apiErrorWithDetails(response, fallback);
      }

      const data = await response.json().catch(() => null);
      if (!data?.result?.success || !data.accessToken) {
        throw new Error(
          arabicMessage(data?.result?.message) || arabicMessage(data?.message) || i18n.t("account.register.failed")
        );
      }
      return data.accessToken;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });
};
