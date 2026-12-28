import "../../../locale/admin";
import { lazy, useEffect, useRef, useState } from "react";
import { ArrowLeft, Award } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router-dom";
import PageMeta from "../../../components/common/PageMeta";
import { TOKEN_KEY } from "../../../constants/token-key";
import { useBadgeRules } from "../../../hooks/badges/useAdminBadges";
import Button from "../../../ui/Button";
import Container from "../../../ui/Container";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import ErrorState from "../../../ui/ErrorState";
import AdminNav from "../AdminNav";
import AdminWait from "../AdminWait";
import BadgeFormView from "./BadgeForm";
import BadgeList from "./BadgeList";
import BadgeMembers from "./BadgeMembers";
import { isRefused, viewOf } from "./badge-rules";

// The page of an address that isn't there, the very one (utils/routes).
const NotFound = lazy(() => import("../../not-found/page"));

/**
 * The admins' badges, /admin/badges: every badge with how many have each level, switching one on and off; ?new and ?edit=
 * the form of one; ?members= who has it, giving it by hand and taking it back. It works while badges are off for the
 * members (it says so at the top), so that they can be prepared.
 *
 * For whom the server lets: whoever it refuses, and a guest, gets the page of an address that isn't there, as at
 * /admin/reports. Not a search result (robots.txt, and the page's own noindex).
 */
const AdminBadgesPage = () => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const [searchParams] = useSearchParams();
  const query = useBadgeRules();
  // The server has shown this visitor the rules: from then on the page may say what it is while it loads.
  const [isAllowed, setIsAllowed] = useState(false);
  if (query.data && !isAllowed) setIsAllowed(true);

  // Another view of the page starts at its top, and says its heading.
  const heading = useRef(null);
  const shown = useRef(search);
  useEffect(() => {
    if (shown.current === search) return;
    shown.current = search;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [search]);

  if (!Cookies.get(TOKEN_KEY) || isRefused(query.error)) return <NotFound />;
  if (!isAllowed || !query.data) {
    if (!query.isError) return <AdminWait />;
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
      </Container>
    );
  }

  const rules = query.data;
  const view = viewOf(searchParams);
  const badge = view.key ? rules.badges.find((one) => one.key === view.key) : null;
  let body;
  if (view.name === "list") {
    body = <BadgeList rules={rules} pathname={pathname} onRefresh={() => query.refetch()} isRefreshing={query.isFetching} />;
  } else if (view.name === "new") body = <BadgeFormView rules={rules} badge={null} pathname={pathname} />;
  else if (!badge) body = <EmptyState icon={Award} titleAs="h1" title={t("admin.badges.missing")} />;
  else if (view.name === "edit") body = <BadgeFormView rules={rules} badge={badge} pathname={pathname} />;
  else body = <BadgeMembers key={badge.key} rules={rules} badge={badge} view={view} pathname={pathname} />;

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:pt-8">
      <PageMeta title="إدارة الشارات | سرد" robots="noindex" />
      <AdminNav page="badges" />
      <div ref={heading} tabIndex={-1} className="flex flex-col gap-6 outline-hidden">
        {view.name !== "list" && (
          <Button href={pathname} variant="text" size="compact" icon={ArrowLeft} mirror className="-ms-3 self-start">
            {t("admin.badges.back")}
          </Button>
        )}
        {query.isError && <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />}
        {body}
      </div>
    </Container>
  );
};

export default AdminBadgesPage;
