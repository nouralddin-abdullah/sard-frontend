import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * DELETE /api/novels/{novelId}/entities/relationships/{relationshipId}: gone from both entries. Both are read again
 * (before the redesign this refreshed every wiki's entries on the site).
 */
export const useDeleteRelationship = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, relationshipId }) =>
      entityRequest("DELETE", `${wikiApi(novelId)}/relationships/${relationshipId}`, { fallback: "تعذّر حذف العلاقة" }),
    onSuccess: (_, { novelId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entity", novelId] }),
        queryClient.invalidateQueries({ queryKey: ["entities", novelId] }),
      ]),
  });
};
