import "../../locale/account";
import { useTranslation } from "react-i18next";
import AuthDivider from "../../components/auth/AuthDivider";
import AuthPanel from "../../components/auth/AuthPanel";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import LoginForm from "../../components/auth/LoginForm";
import DefaultMeta from "../../components/common/DefaultMeta";
import Button from "../../ui/Button";

/**
 * /login (docs/design/page-inventory.md Phase 4, DS §12 auth): the h1 «مرحباً بعودتك», «المتابعة مع Google» (which asks
 * for the 13+ terms first, once per browser: Google may create the account), «أو», the email/password form, and the
 * one blue link, to /register. /login stays indexable with the site's default head (docs/seo/indexing-decisions.md,
 * tests/seo-meta golden), which DefaultMeta sets again, so a guest the studio sends here doesn't keep its title.
 */
export default function LoginPage() {
  const { t } = useTranslation();

  return (
    <>
      <DefaultMeta />
      <AuthPanel
        title={t("auth.login.title")}
        subtitle={t("account.login.subtitle")}
        footer={
          <>
            <span>{t("auth.login.noAccount")}</span>
            <Button variant="link" href="/register">
              {t("auth.login.signUp")}
            </Button>
          </>
        }
      >
        <GoogleAuthButton askConsent />
        <AuthDivider />
        <LoginForm />
      </AuthPanel>
    </>
  );
}
