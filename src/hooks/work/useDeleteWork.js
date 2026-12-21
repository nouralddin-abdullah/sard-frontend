import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { deletedAlready, isWorkQuery, withoutWork } from "../../pages/work/studio/work-actions.js";
import { apiError } from "../../utils/api-error";

// DELETE /api/myworks/{id}/delete: the novel is gone for everyone, its author included, with its chapters, comments and
// reviews (a soft delete on the server, out of the rankings too; no way back). 200 { success, message }; a refusal
// carries the API's code, status and Arabic message: 404 NovelNotFound (already deleted, from the app or another
// window), 403 NotOwner, 400 OperationFailed.
const deleteWork = async ({ workId }) => {
  if (!workId) throw new Error("Missing work identifier");

  const accessToken = Cookies.get(TOKEN_KEY);
  const headers = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${BASE_URL}/api/myworks/${workId}/delete`, {
    method: "DELETE",
    headers,
  });

  if (!response.ok) {
    throw await apiError(response, "تعذّر حذف الرواية. حاول مرة أخرى.");
  }

  return response.json().catch(() => ({}));
};

// Her lists lose the novel at once and are read again; what readers see is read again. The novel's own queries (its
// page in the studio, its chapters; matched by id in any case, isWorkQuery) are left alone while the page showing them
// is still open: read again they would only find it gone, and the page drops them once it has left (`forgetWork`). Those
// nothing shows any more (she left the page while the delete ran) go now.
const dropWork = (queryClient, workId) => {
  queryClient.setQueriesData({ queryKey: ["my-works"] }, (data) => withoutWork(data, workId));
  queryClient.removeQueries({ predicate: (query) => isWorkQuery(query.queryKey, workId), type: "inactive" });
  queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] === "my-works" && !isWorkQuery(query.queryKey, workId),
  });
  queryClient.invalidateQueries({ queryKey: ["novel"] });
  queryClient.invalidateQueries({ queryKey: ["author-novels"] });
  queryClient.invalidateQueries({ queryKey: ["user-works"] });
};

/**
 * Deletes one of her novels. The API's 404 (NovelNotFound, deletedAlready) means it was deleted already (in the app, in
 * another window): gone just the same. Any other 404 (a route or the host) is a failure: nothing is dropped.
 */
export const useDeleteWork = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["delete-work"],
    mutationFn: deleteWork,
    onSuccess: (_data, { workId }) => dropWork(queryClient, workId),
    onError: (error, { workId }) => {
      if (deletedAlready(error)) dropWork(queryClient, workId);
    },
  });
};

/** Drops a deleted novel's own queries (its page and chapters in the studio), once nothing shows them. */
export const forgetWork = (queryClient, workId) =>
  queryClient.removeQueries({ predicate: (query) => isWorkQuery(query.queryKey, workId) });
