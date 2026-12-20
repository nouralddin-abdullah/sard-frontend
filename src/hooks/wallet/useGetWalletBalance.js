import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// GET /api/wallet: the signed-in member's points. currentBalance (below zero after a refunded purchase whose points were
// already spent), totalRecharged, totalWithdrawn, totalSpent, totalEarned, withdrawable (what a withdrawal request can
// ask for now), pendingEarnings (earnings still on hold) and nextReleaseAt (UTC, or null). README «Wallet: what can be
// withdrawn». A failure is an Error with the API's Arabic message and status.
const fetchWalletBalance = async () => {
  const token = Cookies.get(TOKEN_KEY);
  const response = await fetch(`${BASE_URL}/api/wallet`, {
    headers: { accept: "*/*", Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل رصيدك");
  return response.json();
};

export const useGetWalletBalance = (enabled = true) => {
  return useQuery({
    queryKey: ["walletBalance"],
    queryFn: fetchWalletBalance,
    enabled: enabled, // Only fetch when explicitly enabled
    staleTime: 30000, // 30 seconds
  });
};
