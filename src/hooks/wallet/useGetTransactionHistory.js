import { useInfiniteQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

const PAGE_SIZE = 20;

/**
 * The member's points ledger, newest first, page by page (GET /api/wallet/transactions?pageNumber&pageSize): each
 * answer is { transactions: PointTransactionDto[], totalCount }. Signed amounts (positive adds points), the type, an
 * Arabic description, the novel and the gift where there is one. Another page while fewer than totalCount are loaded.
 */
export const useGetTransactionHistory = ({ enabled = true, pageSize = PAGE_SIZE } = {}) =>
  useInfiniteQuery({
    queryKey: ["transactionHistory", "pages", pageSize],
    queryFn: async ({ pageParam }) => {
      const token = Cookies.get(TOKEN_KEY);
      const params = new URLSearchParams({ pageNumber: String(pageParam), pageSize: String(pageSize) });
      const response = await fetch(`${BASE_URL}/api/wallet/transactions?${params}`, {
        headers: { accept: "*/*", Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw await apiError(response, "تعذّر تحميل سجل المعاملات");
      return response.json();
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + (page?.transactions?.length ?? 0), 0);
      return (lastPage?.transactions?.length ?? 0) > 0 && loaded < (Number(lastPage?.totalCount) || 0)
        ? allPages.length + 1
        : undefined;
    },
    enabled,
    staleTime: 30000,
  });
