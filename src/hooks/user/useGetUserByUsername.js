import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import Cookies from "js-cookie";
import { apiError } from "../../utils/api-error";

// GET /api/User/{userName}: a member's public profile, as the signed-in viewer sees it (isFollowing, isBlockedByMe,
// reviewsHidden, commentsHidden). A name the member used before finds them too, under their current userName. 404
// UserNotFound for a name nobody has, a deleted account, or a member who blocked the viewer. A failure is an Error with
// the API's Arabic message, its code and its status (the page tells «not found» from a failure worth retrying); nothing
// is logged.
const getUserByUsername = async (username) => {
  const token = Cookies.get(TOKEN_KEY);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(`${BASE_URL}/api/User/${encodeURIComponent(username)}`, { headers });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل الملف الشخصي");
  return response.json();
};

export const useGetUserByUsername = (username) => {
  return useQuery({
    queryKey: ["user-data", username],
    queryFn: () => getUserByUsername(username),
    enabled: !!username,
    // A name nobody has (4xx) is not asked again; a server or network failure once, as the app's other queries.
    retry: (failures, error) => !(error?.status >= 400 && error?.status < 500) && failures < 1,
  });
};
