import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { useGetUnreadCount } from "../../hooks/notification/useGetUnreadCount";
import { forgetTermsConsent } from "../../components/auth/terms-consent";
import useAuthStore from "../../store/authTokenStore";
import { LOGIN_PATH } from "./nav";

/** A profile photo URL that changes when the profile is fetched again (the API may keep the same file name). */
const freshPhoto = (url, version) => {
  if (!url) return null;
  return `${url}${url.includes("?") ? "&" : "?"}t=${version}`;
};

/**
 * The signed-in member as the shell needs them: `user` (null for a guest), `loading` while a stored token is still
 * being checked (the header shows a placeholder then, not «دخول»), the unread notification count, the photo URL, and
 * `signOut`, which clears the token and every cached query and reloads on the sign-in page, as the old header did.
 */
export const useSession = () => {
  const { data, isLoading, dataUpdatedAt } = useGetLoggedInUser();
  const { data: unread } = useGetUnreadCount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const deleteToken = useAuthStore((state) => state.deleteToken);

  const user = data?.userName ? data : null;

  const signOut = useCallback(() => {
    Cookies.remove(TOKEN_KEY);
    deleteToken();
    // The next person on this computer confirms the 13+ terms again before a Google sign-in (as the app forgets it).
    forgetTermsConsent();
    queryClient.clear();
    navigate(LOGIN_PATH);
    window.location.reload();
  }, [deleteToken, navigate, queryClient]);

  return {
    user,
    loading: isLoading,
    name: user ? (user.displayName || user.userName).trim() : "",
    photo: user ? freshPhoto(user.profilePhoto, dataUpdatedAt) : null,
    unreadCount: user ? Number(unread?.unreadCount) || 0 : 0,
    signOut,
  };
};

const hasAnyWork = async () => {
  const response = await fetch(`${BASE_URL}/api/myworks?PageNumber=1&PageSize=1`, {
    headers: { Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}` },
  });
  if (!response.ok) throw new Error(`myworks ${response.status}`);
  const page = await response.json();
  return (page?.items?.length ?? 0) > 0 || Number(page?.totalItemsCount ?? page?.totalCount) > 0;
};

/**
 * Whether the member has written a novel (the app's hasWorksProvider): the phone header shows the studio's pen only to
 * them (docs/design/web-design-system.md §11.1, D17). my-profile has no such field, so it asks for one work. False while
 * unknown or when the request fails: the pen is a shortcut, and the account menu always has the studio.
 */
export const useIsAuthor = (enabled) => {
  const { data } = useQuery({
    queryKey: ["my-works", "has-works"],
    queryFn: hasAnyWork,
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  return data === true;
};
