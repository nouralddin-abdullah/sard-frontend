import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/relationships/{relationshipId} (JSON: label and reverseLabel as the relationship
 * stores them, from its source's side: the caller swaps them when editing from its target's side). Both entries are
 * read again.
 */
export const useUpdateRelationship = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, relationshipId, relationshipData }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/relationships/${relationshipId}`, {
        json: relationshipData,
        fallback: "تعذّر حفظ العلاقة",
      }),
    onSuccess: (_, { novelId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entity", novelId] }),
        queryClient.invalidateQueries({ queryKey: ["entities", novelId] }),
      ]),
  });
};
