import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

const authHeaders = () => {
  const token = Cookies.get(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/** A page of the API's paged lists ({ items, totalPages, totalItemsCount }): the next page's number, or undefined. */
const nextPage = (lastPage, allPages) =>
  (lastPage?.items?.length ?? 0) > 0 && allPages.length < (Number(lastPage?.totalPages) || 0) ? allPages.length + 1 : undefined;

/**
 * A member's posts, newest first, page by page (GET /api/posts/user/{userId}?pageNumber&pageSize): the profile's posts
 * tab with «عرض المزيد». The page is empty when the viewer and the member blocked each other (#52). The "userPosts" key
 * prefix is what writing, deleting, liking and blocking refresh.
 */
export const useGetUserPosts = (userId, pageSize = 10, { enabled = true } = {}) =>
  useInfiniteQuery({
    queryKey: ["userPosts", userId, pageSize],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ pageSize: String(pageSize), pageNumber: String(pageParam) });
      const response = await fetch(`${BASE_URL}/api/posts/user/${encodeURIComponent(userId)}?${params}`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw await apiError(response, "تعذّر تحميل المنشورات");
      return response.json();
    },
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: Boolean(userId) && enabled,
  });

/**
 * One post (GET /api/posts/{postId}, #52), for a shared link (/profile/{userName}?post={postId}): 404 PostNotFound
 * «هذا المنشور لم يعد موجودًا» once deleted, 404 PostUnavailable «هذا المنشور غير متاح» to someone its author blocked.
 * The error carries the code and status; an id that can't be one is not asked for.
 */
export const useGetPost = (postId, { enabled = true } = {}) =>
  useQuery({
    queryKey: ["post", postId],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}/api/posts/${encodeURIComponent(postId)}`, { headers: authHeaders() });
      if (!response.ok) throw await apiError(response, "تعذّر تحميل المنشور");
      return response.json();
    },
    enabled: Boolean(postId) && enabled,
    retry: (failures, error) => !(error?.status >= 400 && error?.status < 500) && failures < 1,
  });
