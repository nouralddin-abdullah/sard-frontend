import { useInfiniteQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

/**
 * The member's notifications, newest first, 20 a page (GET /api/notifications): { notifications, totalCount,
 * unreadCount, pageNumber, pageSize, totalPages }. Each notification: id, type, actorId, actorDisplayName,
 * actorProfilePhoto, message, actionUrl, isRead, createdAt, relatedEntityId, relatedEntityType, and what the message
 * names as it is now (novelId, novelSlug, novelTitle, chapterId, chapterTitle, readingListName, giftId, giftNameAr,
 * giftCount, giftTransactionId, giftMessage; null where they don't apply).
 */
const fetchNotifications = async ({ pageParam = 1, unreadOnly = false }) => {
  const token = Cookies.get(TOKEN_KEY);

  const params = new URLSearchParams({
    pageNumber: pageParam.toString(),
    pageSize: "20",
  });

  if (unreadOnly) {
    params.append("unreadOnly", "true");
  }

  const response = await fetch(
    `${BASE_URL}/api/notifications?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  // The same words as the page's own (notifications.loadFailed), for a lost connection too.
  if (!response.ok) throw await apiError(response, "تعذّر تحميل الإشعارات");

  return response.json();
};

export const useGetNotifications = (unreadOnly = false) => {
  return useInfiniteQuery({
    queryKey: ["notifications", unreadOnly],
    queryFn: ({ pageParam = 1 }) => fetchNotifications({ pageParam, unreadOnly }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.pageNumber < lastPage.totalPages) {
        return lastPage.pageNumber + 1;
      }
      return undefined;
    },
    staleTime: 30000, // 30 seconds
  });
};
