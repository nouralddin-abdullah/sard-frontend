import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import { markEveryRead, restore, snapshot } from "./notification-cache";

// PATCH /api/notifications/read-all: 204, also when none was unread.
const markAllNotificationsRead = async () => {
  const token = Cookies.get(TOKEN_KEY);

  const response = await fetch(`${BASE_URL}/api/notifications/read-all`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) throw await apiError(response, "تعذّر تحديد الإشعارات كمقروءة.");

  // 204 No Content doesn't have a body
  if (response.status === 204) {
    return { success: true };
  }

  return response.json();
};

/**
 * Marks every notification read: the dots go at once, the bell's and the bottom nav's included
 * (notification-cache.js); a refusal brings them back. Either way the lists and the count are asked again afterwards.
 */
export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const saved = snapshot(queryClient);
      markEveryRead(queryClient);
      return { saved };
    },
    onError: (_error, _variables, context) => restore(queryClient, context?.saved),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
};
