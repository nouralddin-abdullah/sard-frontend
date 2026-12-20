import { useInfiniteQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

/**
 * The member's recharge or withdrawal requests, newest first, page by page: GET /api/wallet/{recharge|withdraw}
 * ?pageNumber&pageSize[&status=Pending|Approved|Rejected], answered { requests, totalCount }. `queryKey` keeps the
 * prefix that a new request and a cancel refresh ("rechargeHistory", "withdrawHistory").
 */
export const requestHistoryQuery = ({ key, path, status, pageSize, enabled, failure }) => ({
  queryKey: [key, status ?? "all", pageSize],
  queryFn: async ({ pageParam }) => {
    const token = Cookies.get(TOKEN_KEY);
    const params = new URLSearchParams({ pageNumber: String(pageParam), pageSize: String(pageSize) });
    if (status) params.set("status", status);
    const response = await fetch(`${BASE_URL}${path}?${params}`, {
      headers: { accept: "*/*", Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw await apiError(response, failure);
    return response.json();
  },
  initialPageParam: 1,
  getNextPageParam: (lastPage, allPages) => {
    const loaded = allPages.reduce((count, page) => count + (page?.requests?.length ?? 0), 0);
    return (lastPage?.requests?.length ?? 0) > 0 && loaded < (Number(lastPage?.totalCount) || 0) ? allPages.length + 1 : undefined;
  },
  enabled,
  staleTime: 30000,
});

export const usePagedRequests = (options) => useInfiniteQuery(requestHistoryQuery(options));
