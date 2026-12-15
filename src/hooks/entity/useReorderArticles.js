import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/{entityId}/articles/reorder ({ orderedArticleIds }): every article of the entry,
 * each once, in her order; otherwise (one added or deleted meanwhile) the API refuses with OperationFailed. Resolves
 * once the entry is read again.
 */
export const useReorderArticles = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId, orderedArticleIds }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/${entityId}/articles/reorder`, {
        json: { orderedArticleIds },
        fallback: "تعذّر حفظ ترتيب المقالات",
      }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
