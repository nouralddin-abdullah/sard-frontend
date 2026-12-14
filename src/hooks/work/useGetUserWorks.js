import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { useInfiniteQuery } from "@tanstack/react-query";
import { apiError } from "../../utils/api-error";

const buildQueryString = (pageNumber, pageSize) => {
  const params = new URLSearchParams();
  params.set("pageNumber", pageNumber.toString());
  params.set("pageSize", pageSize.toString());
  return params.toString();
};

// GET /api/myworks/user/{userId}: a member's published novels, page by page (the profile's works tab, and whether the
// profile is an author's for its head tags). A failure is an Error with the API's message and status; nothing is
// logged (the tab shows it with a retry).
const getUserWorks = async ({ userId, pageNumber, pageSize }) => {
  const accessToken = Cookies.get(TOKEN_KEY);
  const queryString = buildQueryString(pageNumber, pageSize);
  const response = await fetch(`${BASE_URL}/api/myworks/user/${userId}?${queryString}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل الأعمال");
  return response.json();
};

export const useGetUserWorks = ({
  userId,
  pageSize = 9,
  enabled = true,
} = {}) => {
  return useInfiniteQuery({
    queryKey: ["user-works", userId, pageSize],
    queryFn: ({ pageParam = 1 }) =>
      getUserWorks({ userId, pageNumber: pageParam, pageSize }),
    getNextPageParam: (lastPage, allPages) => {
      const nextPage = allPages.length + 1;
      return lastPage.items?.length > 0 && nextPage <= lastPage.totalPages
        ? nextPage
        : undefined;
    },
    initialPageParam: 1,
    enabled: enabled && !!userId,
  });
};
