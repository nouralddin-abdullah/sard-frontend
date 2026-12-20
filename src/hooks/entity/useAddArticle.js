import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * POST /api/novels/{novelId}/entities/{entityId}/articles (JSON: title, which may be "" but must be sent; content, the
 * editor's HTML; orderIndex). The novel's author only. Resolves once the entry is read again.
 */
export const useAddArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId, data }) =>
      entityRequest("POST", `${wikiApi(novelId)}/${entityId}/articles`, { json: data, fallback: "تعذّر إضافة المقالة" }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
