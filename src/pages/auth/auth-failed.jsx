import "../../locale/account";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert, Ban } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import AuthPanel from "../../components/auth/AuthPanel";
import AuthStatus from "../../components/auth/AuthStatus";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import { googleFailureReason } from "./google-errors";
import Button from "../../ui/Button";

const SUPPORT_EMAIL = "support@sardnovels.com";

// Google sign-in refused because a moderator suspended the account: the API sends
// ?error=account_suspended&until=yyyy-MM-dd (UTC), or &permanent=1.
const suspensionMessage = (urlParams) => {
  const contact = "للاستفسار راسلنا على support@sardnovels.com";
  const until = urlParams.get("until");
  return urlParams.get("permanent") === "1" || !until
    ? `تم إيقاف حسابك نهائياً لمخالفته قواعد سرد. ${contact}`
    : `تم إيقاف حسابك مؤقتاً حتى ${until.replace(/-/g, "/")} لمخالفته قواعد سرد. ${contact}`;
};

// What the address says went wrong (read once, as the page opens): a suspension, or the reason for Google's error code
// (google-errors.js), said in Arabic. The raw code and any description that comes with it are never shown.
const readFailure = () => {
  const urlParams = new URLSearchParams(window.location.search);
  const errorParam = urlParams.get("error");
  if (errorParam === "account_suspended") return { suspension: suspensionMessage(urlParams), reason: null };
  return { suspension: null, reason: googleFailureReason(errorParam) };
};

/**
 * /auth/error (docs/design/page-inventory.md Phase 4): where a failed Google sign-in lands (the API's callback adds
 * ?error=, and for a suspended account ?until= or ?permanent=). A centered state page with the texts as they were, the
 * reason in Arabic under «تفاصيل الخطأ:», Google again, the email sign-in, and the support address. noindex.
 */
const AuthFailure = () => {
  const { t } = useTranslation();
  const [{ suspension, reason }] = useState(readFailure);

  return (
    <>
      <PageMeta title={t("account.failure.metaTitle")} robots="noindex" />
      <AuthPanel>
        <AuthStatus
          icon={suspension ? Ban : CircleAlert}
          title={suspension ? "تم إيقاف حسابك" : t("auth.failure.title")}
          actions={
            <>
              <GoogleAuthButton askConsent />
              <Button variant="text" fullWidth href="/login">
                {t("account.failure.signInWithEmail")}
              </Button>
            </>
          }
        >
          <p>{suspension || t("auth.failure.message")}</p>
          {reason && (
            <div className="rounded-input bg-surface-container-high p-3 text-start text-body-sm">
              <p className="text-label-md text-on-surface">{t("auth.failure.errorDetails")}</p>
              <p className="mt-1 text-on-surface-variant">{t(`account.failure.reasons.${reason}`)}</p>
            </div>
          )}
        </AuthStatus>
        <p className="mt-6 text-center text-body-sm text-on-surface-variant">
          {t("auth.failure.stillTrouble")}{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="relative font-bold text-accent-text underline-offset-4 hover:underline hit-target"
          >
            {t("auth.failure.contactSupport")}
          </a>
        </p>
      </AuthPanel>
    </>
  );
};

export default AuthFailure;
