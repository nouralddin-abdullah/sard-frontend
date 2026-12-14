import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// DELETE /api/posts/{postId}: the author deletes their own post. 204; 400 PostNotFound «هذا المنشور لم يعد موجودًا»;
// 403 NotOwner. Throws an Error with the API's Arabic message (or a fallback), its code and status.
export const useDeletePost = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId) => {
      const accessToken = Cookies.get(TOKEN_KEY);
      const response = await fetch(`${BASE_URL}/api/posts/${postId}`, {
        method: "DELETE",
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) throw await apiError(response, "تعذّر حذف المنشور. حاول مرة أخرى.");
      return postId;
    },
    onSuccess: (postId) => {
      // Refresh the profile post lists (key used by useGetUserPosts) so the post disappears without a reload.
      queryClient.invalidateQueries({ queryKey: ["userPosts"] });
      queryClient.removeQueries({ queryKey: ["post", postId] });
      queryClient.removeQueries({ queryKey: ["postComments", postId] });
    },
    // The caller (AboutMePost) says how it went.
  });
};
