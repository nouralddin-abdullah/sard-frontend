import "../../locale/account";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CircleCheck } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import AuthPanel from "../../components/auth/AuthPanel";
import AuthStatus from "../../components/auth/AuthStatus";
import useAuthStore from "../../store/authTokenStore";
import Button from "../../ui/Button";
import Spinner from "../../ui/Spinner";
import { rememberSignIn } from "../../utils/recent-sign-in";
import { peekReturnPath, takeReturnPath } from "../../utils/return-path";

// The API redirects here with the JWT in the URL fragment (#token=...), which browsers never
// send to servers. The query form (?token=...) is still accepted while an older API is deployed.
const readTokenFromUrl = () => {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("token");
  if (fromHash) return fromHash;
  return new URLSearchParams(window.location.search).get("token");
};

// passwordReset=1: this Google sign-in took over an account whose email address was never verified (someone may have
// registered it with this person's address), so the password on it was removed and its other sessions ended.
const readPasswordResetFromUrl = () => new URLSearchParams(window.location.hash.slice(1)).get("passwordReset") === "1";

const COUNTDOWN_SECONDS = 3;

/**
 * /auth/success (docs/design/page-inventory.md Phase 4): where Google's sign-in comes back. It stores the token from the
 * hash (or the query), notes when this browser received it (utils/recent-sign-in), strips it from the address bar, and
 * goes back to the page that sent the reader to sign in (utils/return-path) or home, after a 3-second countdown that
 * says which («المتابعة الآن» goes at once). When the sign-in removed a password (passwordReset=1) it says so and waits
 * for «متابعة». A centered state page, noindex.
 */
const AuthSuccess = () => {
  const { t } = useTranslation();
  const setToken = useAuthStore((state) => state.setToken);
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  // Read before the effect strips the fragment from the address bar.
  const [passwordReset] = useState(readPasswordResetFromUrl);
  // A page that sent the reader to sign in (/delete-account, /settings…) gets them back; everyone else goes home. Peeked
  // while rendering (React may render twice), taken once the page is up: leaving it any other way (the header, «تعيين
  // كلمة مرور جديدة») must not leave it behind for the next sign-in in this tab.
  const [returnTo] = useState(() => peekReturnPath() ?? "/");

  const leave = () => navigate(returnTo, { replace: true });

  useEffect(() => {
    const token = readTokenFromUrl();

    // Only handle port redirect in development
    if (import.meta.env.DEV) {
      const currentPort = window.location.port;
      const expectedPort = "5173";

      if (currentPort !== expectedPort && token) {
        // Redirect to the correct dev port with the token
        const correctUrl = `${window.location.protocol}//${window.location.hostname}:${expectedPort}/auth/success#token=${encodeURIComponent(token)}${passwordReset ? "&passwordReset=1" : ""}`;
        window.location.replace(correctUrl);
        return undefined;
      }
    }

    takeReturnPath();

    if (token) {
      setToken(token);
      rememberSignIn(token);
    }

    // Strip the token from the address bar and history so it can't be copied, shared or leaked.
    if (window.location.hash || window.location.search) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }

    // The notice about the removed password waits for the reader to continue.
    if (passwordReset) return undefined;

    const timer = setInterval(() => setCountdown((left) => Math.max(0, left - 1)), 1000);
    return () => clearInterval(timer);
  }, [passwordReset, setToken]);

  useEffect(() => {
    if (passwordReset || countdown > 0) return;
    navigate(returnTo, { replace: true });
  }, [countdown, passwordReset, navigate, returnTo]);

  return (
    <>
      <PageMeta title={t("account.success.metaTitle")} robots="noindex" />
      <AuthPanel>
        {passwordReset ? (
          <AuthStatus
            icon={CircleCheck}
            title={t("auth.success.title")}
            actions={
              <>
                <Button fullWidth onClick={leave}>
                  {t("auth.success.continue")}
                </Button>
                <Button variant="text" fullWidth href="/forgot-password" replace>
                  {t("auth.success.setNewPassword")}
                </Button>
              </>
            }
          >
            <div role="alert" className="rounded-card bg-surface-container-high p-4 text-start">
              <p className="text-title-sm text-on-surface">{t("auth.success.passwordRemovedTitle")}</p>
              <p className="mt-1 text-body-md text-on-surface-variant">{t("auth.success.passwordRemovedMessage")}</p>
            </div>
          </AuthStatus>
        ) : (
          <AuthStatus
            icon={CircleCheck}
            title={t("auth.success.title")}
            actions={
              <Button variant="tonal" fullWidth onClick={leave}>
                {t("account.success.continueNow")}
              </Button>
            }
          >
            <p>{t("account.success.message")}</p>
            <p className="flex items-center justify-center gap-2 text-on-surface">
              <Spinner size={16} />
              <span>
                {t(returnTo === "/" ? "account.success.toHome" : "account.success.toPage", { count: countdown })}
              </span>
            </p>
          </AuthStatus>
        )}
      </AuthPanel>
    </>
  );
};

export default AuthSuccess;
