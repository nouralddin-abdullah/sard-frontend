import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import Cookies from "js-cookie";

/**
 * Hook to fetch reading progress for a specific novel
 * 
 * API: GET /api/library/novel/{novelId}/progress
 * 
 * Response:
 * {
 *   hasProgress: boolean,
 *   progress: {
 *     novelId: "uuid",
 *     lastReadChapterId: "uuid",
 *     lastReadChapterNumber: number,
 *     progressPercentage: number,
 *     lastReadAt: "datetime"
 *   } | null
 * }
 * 
 * This helps show which chapters the user has read on the novel page
 */
// fetch, not axios: the novel page asks for this, and axios (14 KB gzipped) would otherwise load with the page.
const fetchNovelReadingProgress = async (novelId, token) => {
  const response = await fetch(`${BASE_URL}/api/library/novel/${novelId}/progress`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل تقدّم القراءة");
  return response.json();
};

export const useGetNovelReadingProgress = (novelId) => {
  const token = Cookies.get(TOKEN_KEY);

  return useQuery({
    queryKey: ["novelReadingProgress", novelId],
    queryFn: () => fetchNovelReadingProgress(novelId, token),
    enabled: Boolean(token && novelId), // Only fetch if user is authenticated and novelId exists
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
};
