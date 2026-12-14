import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * DELETE /api/novels/{novelId}/entities/{entityId}: the entry leaves the wiki (the API marks it deleted). The novel's
 * author only. Afterwards the wiki's entries and sections are read again, and the entries that linked to it; the deleted
 * one is only marked stale (read again when next shown), so the page that deleted it isn't refetched into a 404 while
 * it leaves.
 */
export const useDeleteEntity = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId }) =>
      entityRequest("DELETE", `${wikiApi(novelId)}/${entityId}`, { fallback: "تعذّر حذف المدخل" }),
    onSuccess: (_, { novelId, entityId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId], refetchType: "none" }),
        queryClient.invalidateQueries({ queryKey: ["entities", novelId] }),
        queryClient.invalidateQueries({ queryKey: ["sections", novelId] }),
        queryClient.invalidateQueries({
          queryKey: ["entity", novelId],
          predicate: (query) => String(query.queryKey[2]).toLowerCase() !== String(entityId).toLowerCase(),
        }),
      ]),
  });
};
