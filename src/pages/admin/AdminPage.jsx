import { lazy, useEffect, useRef, useState } from "react";
import { ArrowLeft, RotateCw } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import ErrorState from "../../ui/ErrorState";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";
import { isAdminToken } from "../../utils/token-role";
import AdminNav from "./AdminNav";
import AdminWait from "./AdminWait";
import SignedOutAlert from "./badges/SignedOutAlert";
import { isSignedOut } from "./badges/badge-rules";

// The page of an address that isn't there, the very one (utils/routes).
const NotFound = lazy(() => import("../not-found/page"));

/**
 * An admins' page of rows they make and change (the badges, the frames), with its views in the address's query: the list,
 * and the others with `back` ({ href, label }) over them. `query` reads the rows; `children({ rows, isOut })` is the view,
 * and `saysOut` is false for one that says by itself that the session ended (a form).
 *
 * For whom the server lets: whoever it refuses, and a guest, gets the page of an address that isn't there, as at
 * /admin/reports. What that page would say to an admin and isn't so is said to who has an admin's token (utils/token-role):
 * that the session ended, or that the server doesn't know these rows yet (`notYet`). Once the page has been shown, a session
 * that ends takes nothing off it: what was typed stays, with the way to sign in and back.
 *
 * Not a search result (robots.txt, and the page's own noindex).
 */
const AdminPage = ({ page, metaTitle, title, icon, notYet, query, back = null, saysOut = true, children }) => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  // The server has shown this visitor the rows: from then on the page may say what it is while it loads.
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

  const token = Cookies.get(TOKEN_KEY);
  const status = query.error?.status;
  if (status === 403) return <NotFound />;
  if (!isAllowed || !query.data) {
    if (!token) return <NotFound />;
    if (!query.isError) return <AdminWait />;
    if (status === 401 || status === 404) {
      if (!isAdminToken(token)) return <NotFound />;
      return (
        <>
          <PageMeta title={metaTitle} robots="noindex" />
          {status === 401 ? (
            <GuestEmptyState
              path={`${pathname}${search}`}
              icon={icon}
              title={title}
              message={t("admin.badges.signedOut.whole")}
              description={t("admin.badges.signedOut.wholeText")}
            />
          ) : (
            <Container width="content" className="pt-6 lg:pt-8">
              <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{title}</h1>
              <EmptyState
                icon={icon}
                title={notYet.title}
                description={notYet.text}
                action={
                  <Button size="compact" variant="tonal" icon={RotateCw} loading={query.isFetching} onClick={() => query.refetch()}>
                    {t("admin.badges.refresh")}
                  </Button>
                }
              />
            </Container>
          )}
        </>
      );
    }
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
      </Container>
    );
  }

  const isOut = !token || isSignedOut(query.error);
  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:pt-8">
      <PageMeta title={metaTitle} robots="noindex" />
      <AdminNav page={page} />
      <div ref={heading} tabIndex={-1} className="flex flex-col gap-6 outline-hidden">
        {back && (
          <Button href={back.href} variant="text" size="compact" icon={ArrowLeft} mirror className="-ms-3 self-start">
            {back.label}
          </Button>
        )}
        {isOut && saysOut && <SignedOutAlert>{t("admin.badges.signedOut.page")}</SignedOutAlert>}
        {query.isError && !isOut && <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />}
        {children({ rows: query.data, isOut })}
      </div>
    </Container>
  );
};

export default AdminPage;
