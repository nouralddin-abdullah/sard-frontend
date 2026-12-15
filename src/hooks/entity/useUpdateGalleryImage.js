import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * PATCH /api/novels/{novelId}/entities/gallery/{imageId} (JSON { caption }): "" clears it. Resolves once the entry is
 * read again.
 */
export const useUpdateGalleryImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, imageId, caption }) =>
      entityRequest("PATCH", `${wikiApi(novelId)}/gallery/${imageId}`, {
        json: { imageId, caption },
        fallback: "تعذّر حفظ وصف الصورة",
      }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
