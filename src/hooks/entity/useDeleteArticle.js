import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/** DELETE /api/novels/{novelId}/entities/articles/{articleId}. Resolves once the entry is read again. */
export const useDeleteArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, articleId }) =>
      entityRequest("DELETE", `${wikiApi(novelId)}/articles/${articleId}`, { fallback: "تعذّر حذف المقالة" }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
