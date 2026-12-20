import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// POST /api/novel/{novelId}/privilege/enable { subscriptionCost, privilegeStartSequence }: turns early access on (#94),
// locking the published chapters from that place on, now, each for the server's default days (the web sends no days
// and no subscribersOnly). 200 { success, message }. A refusal is 400 { success: false, code, message } in Arabic:
// InvalidSubscriptionCost (100-2000 whole points, #96), FirstChaptersMustStayFree, InvalidPrivilegeStart,
// TooManyLockedChapters, NotEnoughPublishedChapters, PrivilegeAlreadyEnabled, NotOwner, NovelNotFound.
const enable = async ({ workId, subscriptionCost, privilegeStartSequence }) => {
  const response = await fetch(`${BASE_URL}/api/novel/${workId}/privilege/enable`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}` },
    body: JSON.stringify({ subscriptionCost, privilegeStartSequence }),
  });
  if (!response.ok) throw await apiError(response, "تعذّر تفعيل الوصول المبكر. حاول مرة أخرى.");
  return response.json().catch(() => ({}));
};

/** Every place that shows early access reads it again: the settings, her chapters' locks, the novel page. */
export const refreshEarlyAccess = (queryClient, workId) => {
  queryClient.invalidateQueries({ queryKey: ["novel-privilege", workId] });
  queryClient.invalidateQueries({ queryKey: ["my-works", workId, "chapters"] });
  queryClient.invalidateQueries({ queryKey: ["novel"] });
};

export const useEnableEarlyAccess = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["early-access", "enable"],
    mutationFn: enable,
    onSettled: (_data, _error, variables) => refreshEarlyAccess(queryClient, variables.workId),
  });
};
