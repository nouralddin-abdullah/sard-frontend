import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { isWorkPageQuery, withVisibility } from "../../pages/work/studio/work-actions.js";
import { apiError } from "../../utils/api-error";

// PATCH /api/myworks/{id}/draft hides the novel from readers (it can't be opened, and leaves search, the rankings,
// lists and libraries); PATCH /api/myworks/{id}/publish shows it again. No body. 200 { success, message }; a refusal
// carries the API's code, status and Arabic message: 403 NotOwner, 404 NovelNotFound, 400 OperationFailed. Asking
// again for the state it is in succeeds (the server just sets it).
const setVisibility = async ({ workId, hidden }) => {
  if (!workId) throw new Error("Missing work identifier");

  const accessToken = Cookies.get(TOKEN_KEY);
  const headers = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${BASE_URL}/api/myworks/${workId}/${hidden ? "draft" : "publish"}`, {
    method: "PATCH",
    headers,
  });

  if (!response.ok) {
    throw await apiError(response, hidden ? "تعذّر إخفاء الرواية. حاول مرة أخرى." : "تعذّر نشر الرواية. حاول مرة أخرى.");
  }

  return response.json().catch(() => ({}));
};

export const useWorkVisibility = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["work-visibility"],
    mutationFn: setVisibility,
    onSuccess: (_data, { workId, hidden }) => {
      // Her page says so at once (keyed on its address's id, in whatever case: isWorkPageQuery); then it, her list and
      // what readers see are read again.
      queryClient.setQueriesData({ predicate: (query) => isWorkPageQuery(query.queryKey, workId) }, (work) =>
        withVisibility(work, hidden)
      );
      queryClient.invalidateQueries({ queryKey: ["my-works"] });
      queryClient.invalidateQueries({ queryKey: ["novel"] });
      queryClient.invalidateQueries({ queryKey: ["author-novels"] });
      queryClient.invalidateQueries({ queryKey: ["user-works"] });
    },
  });
};
