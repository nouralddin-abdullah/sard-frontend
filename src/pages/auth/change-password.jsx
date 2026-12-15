import "../../locale/account";
import { useTranslation } from "react-i18next";
import PageMeta from "../../components/common/PageMeta";
import ChangePasswordForm from "../../components/auth/ChangePasswordForm";

/**
 * /change-password?UserId=…&token=… (docs/design/page-inventory.md Phase 4): the reset email's link, «كلمة مرور جديدة».
 * Its own title and noindex (decision D10; public/_headers sends the same).
 */
export default function ChangePasswordPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title={t("account.reset.metaTitle")} robots="noindex" />
      <ChangePasswordForm />
    </>
  );
}
