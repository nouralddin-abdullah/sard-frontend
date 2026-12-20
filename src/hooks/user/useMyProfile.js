import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import i18n from "../../i18n";
import { apiError } from "../../utils/api-error";

// GET /api/User/my-profile for a page that must tell a session that ended (401: the token expired, was signed out
// everywhere, or the account was suspended or deleted) from a failure: /settings. Unlike useGetLoggedInUser (the
// shell's: null for a session that ended, an error otherwise, and the shell shows a guest in both cases), a 401 is an
// error too, with the status (apiError), so the page can say which. The key sits under ["me"], so whatever refreshes
// the member's profile (update-me, a first password) refreshes this one too.
export const useMyProfile = (token) =>
  useQuery({
    queryKey: ["me", "settings", token],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}/api/User/my-profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw await apiError(response, i18n.t("account.settings.loadFailed"));
      return response.json();
    },
    enabled: Boolean(token),
    retry: false,
  });
