import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import { refreshEarlyAccess } from "./useEnableEarlyAccess";

// PATCH /api/novel/{novelId}/privilege { newSubscriptionCost?, newPrivilegeStartSequence? }: a new price (for new
// subscribers), and the first locked chapter moved forward (the locked chapters before it open to everyone, for good).
// 200 { success, message }. A refusal is 400 { success: false, code, message } in Arabic: NoChanges,
// InvalidSubscriptionCost, PrivilegeStartCannotMoveBack, InvalidPrivilegeStart, PrivilegeNotEnabled, NotOwner.
const update = async ({ workId, newSubscriptionCost, newPrivilegeStartSequence }) => {
  const body = {};
  if (newSubscriptionCost !== undefined) body.newSubscriptionCost = newSubscriptionCost;
  if (newPrivilegeStartSequence !== undefined) body.newPrivilegeStartSequence = newPrivilegeStartSequence;
  const response = await fetch(`${BASE_URL}/api/novel/${workId}/privilege`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await apiError(response, "تعذّر حفظ إعدادات الوصول المبكر. حاول مرة أخرى.");
  return response.json().catch(() => ({}));
};

export const useUpdateEarlyAccess = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["early-access", "update"],
    mutationFn: update,
    onSettled: (_data, _error, variables) => refreshEarlyAccess(queryClient, variables.workId),
  });
};
