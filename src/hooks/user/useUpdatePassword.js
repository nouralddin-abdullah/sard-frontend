import { useMutation } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import useAuthTokenStore from "../../store/authTokenStore";
import { apiErrorWithDetails } from "../../utils/api-error";

// PATCH /api/User/update-password { currentPassword, newPassword }. A refusal is 400 { code, message, errors }: code
// PasswordMismatch when the current password is wrong (said here in Arabic), Identity's other codes with their Arabic
// descriptions, or the validation problem. The error carries the code.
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
      const error = await apiErrorWithDetails(response, "فشل تحديث كلمة المرور");
      if (error.code === "PasswordMismatch") error.message = "كلمة المرور الحالية غير صحيحة";
      throw error;
    }

    return response.json().catch(() => ({}));
  };

  return useMutation({
    mutationFn: updatePassword,
  });
};
