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
      // The post itself is gone: its cache says so (null, what useGetPost's sheet reads as gone) instead of being
      // removed, which would make the sheet still showing it ask for it again and log the 404.
      queryClient.cancelQueries({ queryKey: ["post", postId], exact: true });
      queryClient.setQueryData(["post", postId], null);
      // Its comments: dropped, unless a sheet still shows them (it is closing); those go when nothing shows them.
      for (const query of queryClient.getQueryCache().findAll({ queryKey: ["postComments", postId] })) {
        if (query.getObserversCount() > 0) queryClient.cancelQueries({ queryKey: query.queryKey, exact: true });
        else queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
      }
    },
    // The caller (AboutMePost) says how it went.
  });
};
