import "../../../locale/admin";
import { Award } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router-dom";
import { useBadgeRules } from "../../../hooks/badges/useAdminBadges";
import EmptyState from "../../../ui/EmptyState";
import AdminPage from "../AdminPage";
import BadgeFormView from "./BadgeForm";
import BadgeList from "./BadgeList";
import BadgeMembers from "./BadgeMembers";
import { viewOf } from "./badge-rules";

/**
 * The admins' badges, /admin/badges: every badge with how many have each level, switching one on and off; ?new and ?edit=
 * the form of one; ?members= who has it, giving it by hand and taking it back. It works while badges are off for the
 * members (it says so at the top), so that they can be prepared. Who sees it: AdminPage.
 */
const AdminBadgesPage = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const query = useBadgeRules();
  const view = viewOf(searchParams);

  return (
    <AdminPage
      page="badges"
      metaTitle="إدارة الشارات | سرد"
      title={t("admin.badges.title")}
      icon={Award}
      notYet={{ title: t("admin.badges.notYet.title"), text: t("admin.badges.notYet.text") }}
      query={query}
      back={view.name === "list" ? null : { href: pathname, label: t("admin.badges.back") }}
      saysOut={view.name !== "new" && view.name !== "edit"}
    >
      {({ rows: rules, isOut }) => {
        if (view.name === "list") {
          return <BadgeList rules={rules} pathname={pathname} onRefresh={() => query.refetch()} isRefreshing={query.isFetching} />;
        }
        if (view.name === "new") return <BadgeFormView rules={rules} badge={null} pathname={pathname} isSignedOut={isOut} />;
        const badge = rules.badges.find((one) => one.key === view.key);
        if (!badge) return <EmptyState icon={Award} titleAs="h1" title={t("admin.badges.missing")} />;
        if (view.name === "edit") return <BadgeFormView rules={rules} badge={badge} pathname={pathname} isSignedOut={isOut} />;
        return <BadgeMembers key={badge.key} rules={rules} badge={badge} view={view} pathname={pathname} />;
      }}
    </AdminPage>
  );
};

export default AdminBadgesPage;
