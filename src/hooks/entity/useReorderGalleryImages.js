import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/{entityId}/gallery/reorder ({ orderedImageIds }): every picture of the entry,
 * each once, in her order; otherwise the API refuses with OperationFailed. Resolves once the entry is read again.
 */
export const useReorderGalleryImages = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId, orderedImageIds }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/${entityId}/gallery/reorder`, {
        json: { orderedImageIds },
        fallback: "تعذّر حفظ ترتيب الصور",
      }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
