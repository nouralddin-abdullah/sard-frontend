import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/{entityId} (multipart): the fields in `data` only (the API applies only the
 * fields sent; an empty one is ignored), and ImageFile for a new picture. The novel's author only. Resolves once the
 * entry, the wiki's entries and its sections are read again (an entry may have moved to another section).
 */
export const useUpdateEntity = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId, data }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/${entityId}`, { form: data, fallback: "تعذّر حفظ المدخل" }),
    onSuccess: (_, { novelId, entityId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
        queryClient.invalidateQueries({ queryKey: ["entities", novelId] }),
        queryClient.invalidateQueries({ queryKey: ["sections", novelId] }),
      ]),
  });
};
