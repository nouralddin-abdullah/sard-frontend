import { useInfiniteQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { nextPageOf } from "./useSearchNovels";

/** GET /api/search/users, page by page (the search page's «أشخاص» tab). Only with a query. */
export const useSearchUsers = ({ query, pageSize = 20, enabled = true }) => {
  const trimmedQuery = query?.trim() ?? "";
  // Signed in, the API also says whom the caller already follows (isFollowing), so the key depends on it.
  const accessToken = Cookies.get(TOKEN_KEY);

  return useInfiniteQuery({
    queryKey: ["searchUsers", trimmedQuery, pageSize, !!accessToken],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({
        query: trimmedQuery,
        pageNumber: String(pageParam),
        pageSize: String(pageSize),
      });

      const headers = { accept: "*/*" };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const response = await fetch(`${BASE_URL}/api/search/users?${params}`, {
        method: "GET",
        headers,
      });

      if (!response.ok) {
        throw new Error("Failed to search users");
      }

      return response.json();
    },
    initialPageParam: 1,
    getNextPageParam: nextPageOf,
    staleTime: 2 * 60 * 1000, // 2 minutes
    enabled: enabled && trimmedQuery.length > 0,
  });
};
