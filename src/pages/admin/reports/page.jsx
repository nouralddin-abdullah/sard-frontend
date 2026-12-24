import "../../../locale/reports";
import { lazy, useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flag, RotateCw } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import PageMeta from "../../../components/common/PageMeta";
import { TOKEN_KEY } from "../../../constants/token-key";
import { useAdminReports, useUpdateReports } from "../../../hooks/moderation/useAdminReports";
import { useGetLoggedInUser } from "../../../hooks/user/useGetLoggedInUser";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import Chip from "../../../ui/Chip";
import ChipRow from "../../../ui/ChipRow";
import Container from "../../../ui/Container";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import ErrorState from "../../../ui/ErrorState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import Spinner from "../../../ui/Spinner";
import { formatNumber } from "../../../ui/format";
import { scrollBehavior } from "../../../ui/useMediaQuery";
import ActionDialog from "./ActionDialog";
import ReportCard from "./ReportCard";
import { FILTERS, LIST_ID, afterAction, apiStatus, isOpen, viewHref, viewOf } from "./report-model";

// The page of an address that isn't there, the very one (utils/routes).
const NotFound = lazy(() => import("../../not-found/page"));

/** Until the server has answered for the first time: nothing that says what the page is. */
const Waiting = () => {
  const { t } = useTranslation();
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLong(true), 800);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="flex min-h-dvh justify-center pt-24" aria-busy="true">
      {isLong ? <Spinner label={t("ui.loading")} className="h-fit text-on-surface-variant" /> : <span className="sr-only">{t("ui.loading")}</span>}
    </div>
  );
};

const ReportsSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-4">
    {Array.from({ length: 3 }, (_, index) => (
      <Card key={index} as="span" className="flex flex-col gap-4">
        <Skeleton variant="text" className="w-1/2 text-title-md" />
        <Skeleton variant="text" lines={2} className="text-body-lg" />
        <Skeleton className="h-28 rounded-input" />
        <Skeleton className="h-10 w-2/3 rounded-full" />
      </Card>
    ))}
  </SkeletonRegion>
);

/**
 * Back and on through the pages: the reports are worked through in order, so it needs no numbers. (With them, the
 * genre page's Pagination would leave its file for one of its own, a request more for its readers.)
 */
const Pages = ({ pathname, status, page, total }) => {
  const { t } = useTranslation();
  if (total <= 1) return null;
  return (
    <nav aria-label={t("ui.pagination.label")} className="flex items-center justify-between gap-3">
      <Button
        href={viewHref(pathname, { status, page: page - 1 })}
        disabled={page <= 1}
        variant="tonal"
        size="compact"
        icon={ChevronLeft}
        mirror
      >
        {t("ui.previous")}
      </Button>
      <p className="text-body-md text-on-surface-variant">{t("ui.pagination.pageOf", { page: formatNumber(page), total: formatNumber(total) })}</p>
      <Button
        href={viewHref(pathname, { status, page: page + 1 })}
        disabled={page >= total}
        variant="tonal"
        size="compact"
        trailingIcon={ChevronRight}
        mirror
      >
        {t("ui.next")}
      </Button>
    </nav>
  );
};

const ReportsPage = () => {
  const { t } = useTranslation();
  const titleId = useId();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const { status: filter, page } = viewOf(searchParams);
  const view = { status: apiStatus(filter), page };
  const query = useAdminReports(view);
  const updateReports = useUpdateReports(view);
  const { data: me } = useGetLoggedInUser();
  // The server has shown this visitor the reports: from then on the page may say what it is while it loads.
  const [isAllowed, setIsAllowed] = useState(false);
  if (query.data && !isAllowed) setIsAllowed(true);
  // The question on screen; it keeps its report while it closes, and each opening starts afresh.
  const [asking, setAsking] = useState({ report: null, action: null, open: false, opening: 0 });

  const top = useRef(`${filter} ${page}`);
  useEffect(() => {
    const shown = `${filter} ${page}`;
    if (top.current !== shown) window.scrollTo({ top: 0, behavior: scrollBehavior() });
    top.current = shown;
  }, [filter, page]);

  // The card that had the focus went away when the list was read again after its question closed.
  useEffect(() => {
    if (asking.report && !asking.open && document.activeElement === document.body) {
      document.getElementById(LIST_ID)?.focus({ preventScroll: true });
    }
  }, [asking, query.data]);

  // Whoever the server refuses gets what any unknown address shows; so does a guest, whom it would refuse.
  const isRefusal = (error) => error?.status === 401 || error?.status === 403;
  const isRefused = isRefusal(query.error);
  if (!Cookies.get(TOKEN_KEY) || isRefused) return <NotFound />;
  if (!isAllowed) {
    if (!query.isError) return <Waiting />;
    return (
      <Container width="text" className="pt-6 lg:pt-8">
        <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
      </Container>
    );
  }

  const { data } = query;
  const items = data?.items ?? [];
  // The last page went away (its reports were closed): the one that is last now.
  if (data && items.length === 0 && data.totalPages > 0 && page > data.totalPages) {
    return <Navigate to={viewHref(pathname, { status: filter, page: data.totalPages })} replace />;
  }

  // Closed ones stay where they are until the list is read again, so that nothing moves under the finger. Until then the
  // next page would pass over as many open ones as were closed here: so the way on is reading this one again.
  const isWorkedOn = filter === "open" && items.some((report) => !isOpen(report));

  const readAgain = async () => {
    await query.refetch();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  // After an action the list may not be what it shows. If it can't be read, the panel that says so is at the top of the
  // page, out of sight from the card she was at: so it is said where she is, too.
  const readAfterAction = async () => {
    const { isError, error } = await query.refetch();
    if (isError && !isRefusal(error)) toast.error(t("reports.notRefreshed"));
  };

  const onDone = async (result) => {
    const { report, action } = asking;
    // Closed meanwhile by somebody else: how is for the server to say.
    if (isOpen(report) && !(result.resolvedReports > 0)) {
      await readAfterAction();
      return;
    }
    const now = new Date().toISOString();
    await updateReports((shown) => afterAction(shown, { report, action, result, filter, now }));
  };

  let body;
  if (query.isPending) body = <ReportsSkeleton />;
  else if (!data) body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  else if (items.length === 0) {
    body = (
      <EmptyState
        icon={Flag}
        title={t(`reports.empty.${filter}`)}
        description={filter === "open" ? t("reports.empty.openHint") : undefined}
      />
    );
  } else {
    body = (
      <>
        <ul className="flex flex-col gap-4">
          {items.map((report) => (
            <li key={report.id}>
              <ReportCard
                report={report}
                myId={me?.id}
                onAct={(chosen, action) =>
                  setAsking((last) => ({ report: chosen, action, open: true, opening: last.opening + 1 }))
                }
              />
            </li>
          ))}
        </ul>
        {isWorkedOn ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="text-body-md text-on-surface-variant">{t("reports.changed")}</p>
            <Button icon={RotateCw} loading={query.isFetching} onClick={readAgain}>
              {t("reports.refreshList")}
            </Button>
          </div>
        ) : (
          <Pages pathname={pathname} status={filter} page={page} total={data.totalPages} />
        )}
      </>
    );
  }

  return (
    <Container width="text" className="flex flex-col gap-6 pt-6 lg:pt-8">
      <PageMeta title="البلاغات | سرد" robots="noindex" />
      <div className="flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h1 id={titleId} className="text-headline-sm text-on-surface lg:text-headline-md">{t("reports.title")}</h1>
          <Button
            variant="text"
            size="compact"
            icon={RotateCw}
            loading={query.isRefetching}
            disabled={query.isPending}
            onClick={() => query.refetch()}
            className="-me-3"
          >
            {t("reports.refresh")}
          </Button>
          {data && data.totalItemsCount > 0 && (
            <p className="w-full text-body-md text-on-surface-variant">
              {t("reports.total", { count: data.totalItemsCount })}
              {data.totalItemsCount > 1 && `، ${t(filter === "open" ? "reports.oldestFirst" : "reports.newestFirst")}`}
            </p>
          )}
        </header>
        <ChipRow label={t("reports.filter.label")}>
          {FILTERS.map((name) => (
            <Chip key={name} href={viewHref(pathname, { status: name })} selected={name === filter}>
              {t(`reports.filter.${name}`)}
            </Chip>
          ))}
        </ChipRow>
      </div>
      {data && query.isError && <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />}
      <section id={LIST_ID} tabIndex={-1} aria-labelledby={titleId} className="flex flex-col gap-6 outline-hidden">
        {body}
      </section>
      {asking.report && (
        <ActionDialog
          key={asking.opening}
          report={asking.report}
          action={asking.action}
          open={asking.open}
          onClose={() => setAsking((last) => ({ ...last, open: false }))}
          onDone={onDone}
          onStale={readAfterAction}
        />
      )}
    </Container>
  );
};

export default ReportsPage;
