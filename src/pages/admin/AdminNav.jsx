import { useTranslation } from "react-i18next";
import Tabs from "../../ui/Tabs";

/** The admins' pages, each a link from the others: shown only to whom the server has shown one of them. */
const AdminNav = ({ page }) => {
  const { t } = useTranslation();
  return (
    <Tabs
      label={t("admin.nav.label")}
      value={page}
      items={[
        { value: "reports", label: t("admin.nav.reports"), href: "/admin/reports" },
        { value: "badges", label: t("admin.nav.badges"), href: "/admin/badges" },
        { value: "frames", label: t("admin.nav.frames"), href: "/admin/frames" },
      ]}
    />
  );
};

export default AdminNav;
