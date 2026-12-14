import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { rememberReturnPath } from "../../utils/return-path";
import { writerCtaTarget } from "./writer-cta";

/**
 * «ابدأ الكتابة الآن» for the visitor on the page: `href` (the studio for a member, sign-up for a guest), `guest`, and
 * for a guest an `onClick` that remembers the studio as the page to come back to once signed in (by e-mail or Google).
 * The member check is the shell's own my-profile query, so it costs no extra request.
 */
export const useWriterCta = () => {
  const hasToken = Boolean(Cookies.get(TOKEN_KEY));
  const me = useGetLoggedInUser();
  const target = writerCtaTarget({ hasToken, member: Boolean(me.data?.userName), loading: me.isLoading });
  const { returnTo } = target;
  return {
    ...target,
    userName: me.data?.userName ?? null,
    onClick: returnTo ? () => rememberReturnPath(returnTo) : undefined,
  };
};
