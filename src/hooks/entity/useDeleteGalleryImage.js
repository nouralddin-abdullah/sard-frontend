import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/** DELETE /api/novels/{novelId}/entities/gallery/{imageId}. Resolves once the entry is read again. */
export const useDeleteGalleryImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, imageId }) =>
      entityRequest("DELETE", `${wikiApi(novelId)}/gallery/${imageId}`, { fallback: "تعذّر حذف الصورة" }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
