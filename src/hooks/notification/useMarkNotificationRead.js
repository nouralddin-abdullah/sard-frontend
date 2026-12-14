import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { toast } from "sonner";
import { apiError, arabicMessage } from "../../utils/api-error";
import { markOneRead, restore, snapshot } from "./notification-cache";

// PATCH /api/notifications/{id}/read: 204, also when it already was read.
const markNotificationRead = async (notificationId) => {
  const token = Cookies.get(TOKEN_KEY);

  const response = await fetch(`${BASE_URL}/api/notifications/${notificationId}/read`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) throw await apiError(response, "تعذّر تحديد الإشعار كمقروء.");

  // 204 No Content doesn't have a body
  if (response.status === 204) {
    return { success: true };
  }

  return response.json();
};

/**
 * Marks one notification read. The row and the unread dot of the header's bell and the bottom nav change at once
 * (notification-cache.js); a refusal puts them back and says why in a toast. Either way the lists and the count are
 * asked again afterwards.
 */
export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const saved = snapshot(queryClient);
      markOneRead(queryClient, notificationId);
      return { saved };
    },
    // Said here, not by the caller: opening a notification leaves the page, and mutate()'s own callbacks don't run once
    // the component that called it is gone. The message is the API's Arabic one, else «تعذّر تحديد الإشعار كمقروء.».
    onError: (error, _notificationId, context) => {
      restore(queryClient, context?.saved);
      toast.error(arabicMessage(error?.message) || "تعذّر تحديد الإشعار كمقروء.");
    },
    onSettled: () => {
      // The lists and the unread count (["notifications", "unread-count"] is under the same prefix).
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
};
