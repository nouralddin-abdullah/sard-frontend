import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import Cookies from "js-cookie";
import { toast } from "sonner";

/**
 * Edits a reading list (PATCH /api/readinglist/{id}, multipart): a field left out stays as it is; description "" clears
 * it; removeCover takes the picture away (the API refuses it together with a new coverImage: 400 CoverConflict). A
 * refusal is the caller's to show (UpdateReadingListModal says it in the sheet): its code (DuplicateListName...) and
 * Arabic message are in error.response.data.
 */
export const useUpdateReadingList = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ readingListId, name, description, isPublic, coverImage, removeCover }) => {
      const token = Cookies.get(TOKEN_KEY);
      const formData = new FormData();
      
      if (name !== undefined) formData.append("name", name);
      if (description !== undefined) formData.append("description", description);
      if (isPublic !== undefined) formData.append("isPublic", isPublic);
      if (coverImage) formData.append("coverImage", coverImage);
      else if (removeCover) formData.append("removeCover", "true");

      const { data } = await axios.patch(
        `${BASE_URL}/api/readinglist/${readingListId}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return data;
    },
    onSuccess: (_, variables) => {
      // Force refetch to get new data (with potential cache-busted image URL)
      queryClient.invalidateQueries({ queryKey: ["myReadingLists"] });
      queryClient.invalidateQueries({ queryKey: ["userReadingLists"] });
      queryClient.invalidateQueries({ 
        queryKey: ["readingList", variables.readingListId],
        refetchType: 'all' 
      });
      toast.success("تم تحديث قائمة القراءة");
    },
  });
};
