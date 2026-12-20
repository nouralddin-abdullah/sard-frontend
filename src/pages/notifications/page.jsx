import "../../locale/notifications";
import { useId, useMemo, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import PageMeta from "../../components/common/PageMeta";
import ReportModal from "../../components/common/ReportModal";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetNotifications } from "../../hooks/notification/useGetNotifications";
import { useGetUnreadCount } from "../../hooks/notification/useGetUnreadCount";
import { useMarkAllNotificationsRead } from "../../hooks/notification/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "../../hooks/notification/useMarkNotificationRead";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { errorMessage } from "../../ui/error-message";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";
import NotificationRow from "./NotificationRow";
import { groupNotifications, monthHeading, uniqueNotifications } from "./notification-list";

/** The list's shape while the first page loads: a group heading, then rows, so nothing moves when it arrives. */
const NotificationsSkeleton = () => (
  <SkeletonRegion className="flex flex-col">
    <Skeleton variant="text" className="mb-1 w-16 text-title-sm" />
    {Array.from({ length: 6 }, (_, index) => (
      <span key={index} className="flex items-start gap-3 px-2 py-3">
        <Skeleton variant="avatar" className="size-12 shrink-0" />
        <span className="flex flex-1 flex-col gap-1">
          <Skeleton variant="text" lines={2} className="text-body-md" />
          <Skeleton variant="text" className="w-16 text-body-sm" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/** One date group: its h2 (اليوم، أمس، آخر 7 أيام، or the month) and its rows, divided at the text column. */
const NotificationGroup = ({ group, onOpen, onReport }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const title = ["today", "yesterday", "week"].includes(group.key) ? t(`notifications.${group.key}`) : monthHeading(group.key);
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-1 text-title-sm text-on-surface-variant">
        {title}
      </h2>
      <ul className="flex flex-col">
        {group.items.map((notification, index) => (
          <li key={notification.id}>
            {index > 0 && <span aria-hidden="true" className="ms-17 me-2 block h-px bg-outline-variant" />}
            <NotificationRow notification={notification} onOpen={onOpen} onReport={onReport} />
          </li>
        ))}
      </ul>
    </section>
  );
};

/**
 * The member's notifications (docs/design/page-inventory.md Phase 3A, docs/design/web-design-system.md §11.15): the h1
 * «الإشعارات» with «تحديد الكل كمقروء», then the rows grouped by date (اليوم، أمس، آخر 7 أيام، then by month), 20 a
 * page with «عرض المزيد». Opening a row and «تحديد الكل كمقروء» take the dots away at once, the bell's and the bottom
 * nav's included, and bring them back if the server refuses (the mark-read hooks). A skeleton while the first page
 * loads, the error with a retry when it failed (never "no notifications" for a failure), and an empty state.
 */
const NotificationsList = () => {
  const { t } = useTranslation();
  const query = useGetNotifications();
  const unread = useGetUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [reportTarget, setReportTarget] = useState(null);

  const items = useMemo(() => uniqueNotifications(query.data?.pages), [query.data]);
  const groups = useMemo(() => groupNotifications(items), [items]);
  const hasUnread = (Number(unread.data?.unreadCount) || 0) > 0 || items.some((item) => !item.isRead);

  // A refusal is said by the hook (a toast), as the page she opened has usually replaced this one by then.
  const open = (notification) => {
    if (!notification.isRead) markRead.mutate(notification.id);
  };

  const markAllRead = () => {
    markAll.mutate(undefined, {
      onSuccess: () => toast.success(t("notifications.markedAll")),
      onError: (error) =>
        toast.error(errorMessage(error) ?? t("notifications.markAllFailed"), {
          action: { label: t("ui.retry"), onClick: () => markAllRead() },
        }),
    });
  };

  let body;
  if (query.isPending) body = <NotificationsSkeleton />;
  else if (query.isError && items.length === 0) {
    body = (
      <ErrorState
        error={query.error}
        message={t("notifications.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (items.length === 0) {
    body = <EmptyState icon={Bell} title={t("notifications.empty")} description={t("notifications.emptyHint")} />;
  } else {
    body = (
      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <NotificationGroup key={group.key} group={group} onOpen={open} onReport={setReportTarget} />
        ))}
        <LoadMore
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={items.length}
        />
      </div>
    );
  }

  return (
    <Container width="text" className="flex flex-col gap-6 pt-6 lg:pt-8">
      {/* The h1 and «تحديد الكل كمقروء» share a row at every width (the app's bar), so the list starts higher. */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("notifications.title")}</h1>
        {items.length > 0 && (
          <Button
            variant="text"
            size="compact"
            icon={CheckCheck}
            disabled={!hasUnread}
            loading={markAll.isPending}
            onClick={markAllRead}
            className="-me-3"
          >
            {t("notifications.markAll")}
          </Button>
        )}
      </header>
      {body}
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </Container>
  );
};

// A guest has no notifications to load: the sign-in state, and no requests (they would answer 401). The bottom nav's
// bell leads here for everyone (docs/design/web-design-system.md §11.2). Not a search result (public/_headers sends
// noindex; decision D10 gives the page its title).
const NotificationsPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title="الإشعارات | سرد" robots="noindex" />
      {Cookies.get(TOKEN_KEY) ? (
        <NotificationsList />
      ) : (
        <GuestEmptyState
          path="/notifications"
          icon={Bell}
          title={t("ui.shell.nav.notifications")}
          message={t("ui.shell.guest.notifications.message")}
          description={t("ui.shell.guest.notifications.description")}
        />
      )}
    </>
  );
};

export default NotificationsPage;
