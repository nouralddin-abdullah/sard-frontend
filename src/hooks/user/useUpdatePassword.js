import { useMutation } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import useAuthTokenStore from "../../store/authTokenStore";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// PATCH /api/User/update-password { currentPassword, newPassword }. A refusal is 400 { code, message, errors }: code
// PasswordMismatch when the current password is wrong (said here in Arabic), Identity's other codes with their Arabic
// descriptions, or the validation problem; 401 when the session ended. The error carries the code and the status.
export const useUpdatePassword = () => {
  const { token } = useAuthTokenStore();

  const updatePassword = async ({ currentPassword, newPassword }) => {
    const response = await fetch(`${BASE_URL}/api/User/update-password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPassword,
        newPassword,
      }),
    });

    if (!response.ok) {
      const error = await apiErrorWithDetails(
        response,
        response.status === 401 ? i18n.t("account.sessionEnded") : "فشل تحديث كلمة المرور"
      );
      if (error.code === "PasswordMismatch") error.message = "كلمة المرور الحالية غير صحيحة";
      throw error;
    }

    return response.json().catch(() => ({}));
  };

  return useMutation({
    mutationFn: updatePassword,
  });
};
