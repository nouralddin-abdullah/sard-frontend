import "../../locale/account";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import AuthDivider from "../../components/auth/AuthDivider";
import AuthPanel from "../../components/auth/AuthPanel";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import RegisterForm from "../../components/auth/RegisterForm";
import DefaultMeta from "../../components/common/DefaultMeta";
import Button from "../../ui/Button";

/**
 * /register (docs/design/page-inventory.md Phase 4, DS §12 auth): the h1 «مرحباً بك», «المتابعة مع Google», «أو», the
 * sign-up form with its 13+ consent, and the one blue link, to /login. The consent box is the page's: checked, it also
 * counts for Google (which otherwise asks in a sheet first), as on the app's sign-up screen. /register stays indexable
 * with the site's default head (docs/seo/indexing-decisions.md, tests/seo-meta golden), which DefaultMeta sets again,
 * so arriving from a page with its own tags doesn't keep them.
 */
export default function RegisterPage() {
  const { t } = useTranslation();
  const [consented, setConsented] = useState(false);

  return (
    <>
      <DefaultMeta />
      <AuthPanel
        title={t("auth.register.title")}
        subtitle={t("account.register.subtitle")}
        footer={
          <>
            <span>{t("account.register.haveAccount")}</span>
            <Button variant="link" href="/login">
              {t("auth.register.login")}
            </Button>
          </>
        }
      >
        <GoogleAuthButton askConsent consented={consented} />
        <AuthDivider />
        <RegisterForm consented={consented} onConsent={setConsented} />
      </AuthPanel>
    </>
  );
}
