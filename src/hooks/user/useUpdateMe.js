import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import i18n from "../../i18n";
import { apiErrorWithDetails } from "../../utils/api-error";

// PATCH /api/User/update-me: the text fields in the query string, the pictures (ProfilePhoto, ProfileBanner) in the
// form; a field left out stays as it is, one sent empty clears it (the bio, the links). 200 { success, message,
// profile }. A refusal is 400 { success: false, code, message } (UserNameTaken, ReservedUserName, InvalidUserName,
// UploadFailed with `field`…) or the validation problem (errors by property); 401 when the session ended. The error
// carries them (details) and the status, with the API's Arabic message.
const updateMe = async (formData) => {
  const token = Cookies.get(TOKEN_KEY);

  const queryParams = new URLSearchParams();
  const fileFields = new FormData();
  let hasFiles = false;

  for (const [key, value] of formData.entries()) {
    if (value instanceof File) {
      fileFields.append(key, value);
      hasFiles = true;
    } else {
      queryParams.append(key, value);
    }
  }

  const url = `${BASE_URL}/api/User/update-me${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;

  const response = await fetch(url, {
    method: "PATCH",
    body: hasFiles ? fileFields : undefined,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await apiErrorWithDetails(
      response,
      response.status === 401 ? i18n.t("account.sessionEnded") : "تعذّر تحديث الملف الشخصي"
    );
  }

  return response.json().catch(() => ({}));
};

export const useUpdateMe = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["user-data"] });
    },
  });
};
