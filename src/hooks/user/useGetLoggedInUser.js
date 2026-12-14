import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// GET /api/User/my-profile with the stored token: the signed-in member's own profile. A session that ended (401: the
// token expired, was signed out everywhere, or the account was suspended or deleted) answers with an empty body, so it
// is not read: the visitor is signed out, which is null (the shell shows «دخول», pages their guest state), without an
// error in the console. Any other failure is an error (the query's error state; nothing is logged).
const getLoggedInUser = async () => {
  const accessToken = Cookies.get(TOKEN_KEY);
  if (!accessToken) return null;

  const response = await fetch(`${BASE_URL}/api/User/my-profile`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (response.status === 401) return null;
  if (!response.ok) throw await apiError(response, "تعذّر تحميل ملفك الشخصي");
  return response.json();
};

export const useGetLoggedInUser = () => {
  const accessToken = Cookies.get(TOKEN_KEY);

  return useQuery({
    queryKey: ["me"],
    queryFn: getLoggedInUser,
    enabled: !!accessToken, // Only run query if token exists
    retry: false, // Don't retry on failure
    staleTime: 1000 * 60 * 5, // 5 minutes - avoid constant refetching
    gcTime: 1000 * 60 * 10, // 10 minutes cache
  });
};
