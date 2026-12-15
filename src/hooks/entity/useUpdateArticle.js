import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/articles/{articleId} (JSON): the title and the content she changed, nothing else
 * (the API applies only the fields sent; the order is the reorder's). Resolves once the entry is read again.
 */
export const useUpdateArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, articleId, data }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/articles/${articleId}`, { json: data, fallback: "تعذّر حفظ المقالة" }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
