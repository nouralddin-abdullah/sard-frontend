import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import Cookies from "js-cookie";

/**
 * Hook to fetch user's reading progress/library
 * API: GET /api/library/reading-progress
 * 
 * Response Schema:
 * {
 *   items: [
 *     {
 *       novelId: "uuid",
 *       title: "string",
 *       slug: "string",
 *       coverImageUrl: "string",
 *       totalChapters: number,
 *       totalAverageScore: number,
 *       totalViews: number,
 *       lastReadChapterId: "uuid",
 *       lastReadChapterNumber: number,
 *       lastReadChapterTitle: "string",
 *       progressPercentage: number (0-100),
 *       lastReadAt: "datetime",
 *       author: {
 *         userName: "string",
 *         displayName: "string",
 *         profilePhoto: "string"
 *       }
 *     }
 *   ],
 *   totalPages: number,
 *   totalItemsCount: number,
 *   itemsFrom: number,
 *   itemsTo: number
 * }
 */
// fetch, not axios: the home asks for this, and axios (14 KB gzipped) would otherwise load with the home's first screen.
const fetchReadingHistory = async (pageNumber, pageSize) => {
  const token = Cookies.get(TOKEN_KEY);
  const params = new URLSearchParams({ pageNumber: String(pageNumber), pageSize: String(pageSize) });
  const response = await fetch(`${BASE_URL}/api/library/reading-progress?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل سجل القراءة");
  return response.json();
};

// `enabled` (default true) holds it back until it is needed (the post composer's novel picker).
export const useGetReadingHistory = (pageNumber = 1, pageSize = 20, { enabled = true } = {}) => {
  const token = Cookies.get(TOKEN_KEY);

  return useQuery({
    queryKey: ["readingHistory", pageNumber, pageSize],
    queryFn: () => fetchReadingHistory(pageNumber, pageSize),
    enabled: Boolean(token) && enabled, // Only fetch if user is authenticated
  });
};

/**
 * The whole library page by page ("load more"), newest reads first.
 * Shares the "readingHistory" key prefix, so tracking progress refreshes it too.
 */
export const useGetReadingHistoryPages = (pageSize = 20) => {
  const token = Cookies.get(TOKEN_KEY);

  return useInfiniteQuery({
    queryKey: ["readingHistory", "pages", pageSize],
    queryFn: ({ pageParam }) => fetchReadingHistory(pageParam, pageSize),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      allPages.length < (lastPage?.totalPages ?? 0) ? allPages.length + 1 : undefined,
    enabled: Boolean(token), // Only fetch if user is authenticated
  });
};
