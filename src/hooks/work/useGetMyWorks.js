import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { useInfiniteQuery } from "@tanstack/react-query";
import { apiError } from "../../utils/api-error";

const EMPTY_FILTERS = Object.freeze({});

const buildQueryString = (pageNumber, pageSize, filters = {}) => {
  const params = new URLSearchParams();
  params.set("PageNumber", pageNumber.toString());
  params.set("PageSize", pageSize.toString());

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    params.set(key, value);
  });

  return params.toString();
};

// GET /api/myworks: the signed-in author's novels, hidden ones included (isDraft, #76), the most recently updated first
// (then by id, #80, so pages never repeat or skip a work), paged ({ items, totalPages, ... }). A failure is an Error
// with the API's Arabic message (else the fallback) and its status: the studio shows it with a retry, never as "no
// novels".
const getMyWork = async ({ pageNumber, pageSize, filters }) => {
  const accessToken = Cookies.get(TOKEN_KEY);
  const queryString = buildQueryString(pageNumber, pageSize, filters);
  const response = await fetch(`${BASE_URL}/api/myworks?${queryString}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) throw await apiError(response, "تعذّر تحميل رواياتك");

  return response.json();
};

export const useGetMyWorks = ({
  pageSize = 9,
  filters = EMPTY_FILTERS,
  enabled = true,
} = {}) => {
  return useInfiniteQuery({
    queryKey: ["my-works", pageSize, filters],
    queryFn: ({ pageParam = 1 }) =>
      getMyWork({ pageNumber: pageParam, pageSize, filters }),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage?.totalPages) return undefined;
      const currentPage = allPages.length;
      return currentPage < lastPage.totalPages ? currentPage + 1 : undefined;
    },
    initialPageParam: 1,
    enabled,
  });
};
