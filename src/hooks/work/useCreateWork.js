import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiErrorWithDetails } from "../../utils/api-error";

// POST /api/myworks, multipart: Title, Summary, GenreIds[i] and the cover file as CoverImageUrl (isDraft left out: a
// novel made on the web is public at once, #76). 200 { success, message, novelId, isDraft }. A refusal is 400: the
// validation problem (errors by field, Arabic), or { success: false, code, message, errorCode } (a refused cover, a
// genre that doesn't exist). The error carries the code (the cover's errorCode too), the status, the fields' messages
// (details.validationErrors) and the API's Arabic message.
const createWork = async (formData) => {
  const accessToken = Cookies.get(TOKEN_KEY);
  const response = await fetch(`${BASE_URL}/api/myworks`, {
    method: "POST",
    body: formData,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const copy = response.clone();
    const error = await apiErrorWithDetails(response, "تعذّر إنشاء الرواية. حاول مرة أخرى.");
    if (!error.code) {
      try {
        const body = await copy.json();
        if (typeof body?.errorCode === "string") error.code = body.errorCode;
      } catch {
        // No JSON body.
      }
    }
    throw error;
  }

  return response.json();
};

export const useCreateWork = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["my-works"],
    mutationFn: createWork,
    // A first novel makes her an author: the phone header's studio pen (useIsAuthor) shows at once; her list has it.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my-works"] }),
  });
};
