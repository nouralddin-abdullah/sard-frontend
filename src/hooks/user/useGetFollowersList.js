import { useInfiniteQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

export const useGetFollowersList = (userId, pageSize = 20, enabled = true) => {
  return useInfiniteQuery({
    queryKey: ["followers-list", userId],
    queryFn: async ({ pageParam = 1 }) => {
      const accessToken = Cookies.get(TOKEN_KEY);
      
      const headers = {};
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const response = await fetch(
        `${BASE_URL}/api/User/followers-list/${userId}?pageNumber=${pageParam}&pageSize=${pageSize}`,
        {
          headers,
        }
      );

      if (!response.ok) throw await apiError(response, "تعذّر تحميل القائمة");

      return response.json();
    },
    getNextPageParam: (lastPage) => {
      const currentPage = Math.ceil(lastPage.itemsTo / pageSize);
      return currentPage < lastPage.totalPages ? currentPage + 1 : undefined;
    },
    enabled: !!userId && enabled,
  });
};
