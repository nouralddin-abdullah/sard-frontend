import "../../../locale/admin";
import { CircleUserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router-dom";
import { useFrameRules } from "../../../hooks/frames/useAdminFrames";
import EmptyState from "../../../ui/EmptyState";
import AdminPage from "../AdminPage";
import { viewOf } from "../badges/badge-rules";
import FrameForm from "./FrameForm";
import FrameList from "./FrameList";

/**
 * The admins' frames, /admin/frames: every frame with its price, its shelf and how many have it, giving one by hand; ?new
 * and ?edit= the form of one. It works while frames are off for the members (it says so at the top), so that they can be
 * prepared. Who sees it: AdminPage.
 */
const AdminFramesPage = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const query = useFrameRules();
  const view = viewOf(searchParams);
  const isForm = view.name === "new" || view.name === "edit";

  return (
    <AdminPage
      page="frames"
      metaTitle="إدارة الإطارات | سرد"
      title={t("admin.frames.title")}
      icon={CircleUserRound}
      notYet={{ title: t("admin.frames.notYet.title"), text: t("admin.frames.notYet.text") }}
      query={query}
      back={isForm ? { href: pathname, label: t("admin.frames.back") } : null}
      saysOut={!isForm}
    >
      {({ rows: rules, isOut }) => {
        if (!isForm) return <FrameList rules={rules} pathname={pathname} onRefresh={() => query.refetch()} isRefreshing={query.isFetching} />;
        const frame = view.name === "edit" ? rules.frames.find((one) => one.key === view.key) : null;
        if (frame === undefined) return <EmptyState icon={CircleUserRound} titleAs="h1" title={t("admin.frames.missing")} />;
        return <FrameForm key={frame?.key ?? ""} frames={rules.frames} frame={frame} pathname={pathname} isSignedOut={isOut} />;
      }}
    </AdminPage>
  );
};

export default AdminFramesPage;
