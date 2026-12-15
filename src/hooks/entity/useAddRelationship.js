import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * POST /api/novels/{novelId}/entities/relationships (JSON: sourceEntityId, targetEntityId, relationType, label: what
 * the source is to the target, reverseLabel: what the target is to the source, description). Both entries are read
 * again (each shows it from its own side), and the wiki's entries.
 */
export const useAddRelationship = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, relationshipData }) =>
      entityRequest("POST", `${wikiApi(novelId)}/relationships`, { json: relationshipData, fallback: "تعذّر إضافة العلاقة" }),
    onSuccess: (_, { novelId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entity", novelId] }),
        queryClient.invalidateQueries({ queryKey: ["entities", novelId] }),
      ]),
  });
};
