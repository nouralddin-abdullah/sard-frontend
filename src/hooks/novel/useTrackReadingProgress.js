import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import Cookies from "js-cookie";

/**
 * Hook to track reading progress
 * API: POST /api/library/track-progress/{chapterId}
 * 
 * Response:
 * {
 *   "success": true,
 *   "message": "Reading progress tracked successfully"
 * }
 * 
 * Behavior:
 * - Creates new progress if first time reading novel
 * - Updates existing progress if novel already tracked
 * - Auto-calculates progress percentage
 * - Only works for authenticated users
 */
export const useTrackReadingProgress = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (chapterId) => {
      const token = Cookies.get(TOKEN_KEY);
      
      // Don't send request if user is not authenticated
      if (!token) {
        return null;
      }

      // fetch, not axios: the chapter reader sends this, and axios (14 KB gzipped) would otherwise load with it. The same
      // request as before: an empty JSON body.
      const response = await fetch(`${BASE_URL}/api/library/track-progress/${chapterId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw await apiError(response, "تعذّر حفظ موضع القراءة");
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    },
    onSuccess: () => {
      // Invalidate reading history and the novel page's "continue reading" so both show the new position
      queryClient.invalidateQueries({ queryKey: ["readingHistory"] });
      queryClient.invalidateQueries({ queryKey: ["novelReadingProgress"] });
    },
    onError: (error) => {
      // Silently fail for unauthenticated users or other errors
      console.log("Failed to track reading progress:", error.message);
    },
  });
};
