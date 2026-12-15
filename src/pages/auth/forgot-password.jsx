import "../../locale/account";
import { useTranslation } from "react-i18next";
import PageMeta from "../../components/common/PageMeta";
import ForgotPasswordForm from "../../components/auth/ForgotPaswordForm";

/**
 * /forgot-password (docs/design/page-inventory.md Phase 4): the reset email's form, then «تحقق من بريدك». Its own title
 * and noindex (decision D10; public/_headers sends the same).
 */
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title={t("account.forgot.metaTitle")} robots="noindex" />
      <ForgotPasswordForm />
    </>
  );
}
