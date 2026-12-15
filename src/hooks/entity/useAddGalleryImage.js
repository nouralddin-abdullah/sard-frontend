import { useMutation, useQueryClient } from "@tanstack/react-query";
import { entityRequest, wikiApi } from "./entity-request";

/**
 * POST /api/novels/{novelId}/entities/{entityId}/gallery (multipart: ImageFile, a JPEG, PNG or WebP of 5 MB at most;
 * Caption; OrderIndex). The novel's author only. Resolves once the entry is read again.
 */
export const useAddGalleryImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId, entityId, formData }) =>
      entityRequest("POST", `${wikiApi(novelId)}/${entityId}/gallery`, { form: formData, fallback: "تعذّر رفع الصورة" }),
    onSuccess: (_, { novelId, entityId }) => queryClient.invalidateQueries({ queryKey: ["entity", novelId, entityId] }),
  });
};
