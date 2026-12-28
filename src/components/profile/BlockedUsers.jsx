import { useEffect, useRef, useState } from "react";
import { Ban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useBlockedUsers, useSetBlocked } from "../../hooks/user/useBlockUser";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import MemberName from "../../ui/MemberName";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { errorMessage } from "../../ui/error-message";

/** The list's shape while the first page loads. */
const BlockedSkeleton = () => (
  <SkeletonRegion className="flex flex-col">
    {Array.from({ length: 3 }, (_, index) => (
      <span key={index} className="flex items-center gap-3 py-3">
        <Skeleton variant="avatar" className="size-12 shrink-0" />
        <span className="flex flex-1 flex-col gap-1">
          <Skeleton variant="text" className="w-2/5 text-title-sm" />
          <Skeleton variant="text" className="w-1/4 text-body-sm" />
        </span>
        <Skeleton className="h-10 w-28 rounded-full" />
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * The settings' blocked members (GET /api/User/blocked, 20 a page with «عرض المزيد», most recent first): each row is
 * the member (a link to the profile: avatar 48, name, @handle) and «إلغاء الحظر» (DELETE /api/User/block/{id}, which
 * is not destructive, so it isn't confirmed). A skeleton while it loads, the error with a retry (never "nobody" for a
 * failure), and an empty state. After an unblock focus moves to the next row's button, or to the section's heading.
 */
const BlockedUsers = () => {
  const { t } = useTranslation();
  const query = useBlockedUsers();
  const { mutateAsync: setBlocked } = useSetBlocked();
  const [unblockingId, setUnblockingId] = useState(null);
  const root = useRef(null);
  const refocus = useRef(null);
  const users = query.data?.pages.flatMap((page) => page.items) ?? [];

  // Once the unblocked row has left the list: the button that took its place, else the section's heading.
  useEffect(() => {
    if (refocus.current === null || users.some((user) => user.userId === refocus.current.userId)) return;
    const { index } = refocus.current;
    refocus.current = null;
    const buttons = root.current?.querySelectorAll("button[data-unblock]") ?? [];
    const next = buttons[Math.min(index, buttons.length - 1)];
    (next ?? root.current?.closest("section")?.querySelector("h2"))?.focus();
  });

  const unblock = async (user, index) => {
    setUnblockingId(user.userId);
    try {
      await setBlocked({ userId: user.userId, blocked: false });
      refocus.current = { userId: user.userId, index };
      toast.success(t("account.settings.blocked.unblocked", { name: user.displayName || user.userName }));
    } catch (error) {
      toast.error(errorMessage(error) ?? t("account.settings.blocked.unblockFailed"));
    } finally {
      setUnblockingId(null);
    }
  };

  let content;
  if (query.isPending) content = <BlockedSkeleton />;
  else if (query.isError && users.length === 0) {
    content = (
      <ErrorState
        className="py-6"
        error={query.error}
        message={t("account.settings.blocked.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (users.length === 0) {
    content = (
      <EmptyState
        className="py-6"
        icon={Ban}
        title={t("account.settings.blocked.emptyTitle")}
        description={t("account.settings.blocked.emptyMessage")}
      />
    );
  } else {
    content = (
      <>
        <ul aria-label={t("account.settings.blocked.list")} className="flex flex-col">
          {users.map((user, index) => {
            const name = user.displayName || user.userName;
            return (
              <li key={user.userId}>
                {index > 0 && <span aria-hidden="true" className="ms-15 block h-px bg-outline-variant" />}
                <div className="flex items-center gap-3 py-3">
                  <Anchor
                    href={`/profile/${encodeURIComponent(user.userName)}`}
                    className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-input py-1 state-layer"
                  >
                    <Avatar src={user.profilePhoto} name={name} size={48} decorative frame={user.frame} />
                    <span className="flex min-w-0 flex-col items-start">
                      <MemberName name={name} badge={user.badge} className="max-w-full text-title-sm text-on-surface" />
                      <span className="max-w-full truncate text-body-sm text-on-surface-variant">
                        <bdi dir="ltr">@{user.userName}</bdi>
                      </span>
                    </span>
                  </Anchor>
                  <Button
                    variant="outlined"
                    size="compact"
                    data-unblock=""
                    aria-label={t("account.settings.blocked.unblockUser", { name })}
                    loading={unblockingId === user.userId}
                    onClick={() => unblock(user, index)}
                  >
                    {t("account.settings.blocked.unblock")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <LoadMore
          className="mt-3"
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={users.length}
        />
      </>
    );
  }

  return <div ref={root}>{content}</div>;
};

export default BlockedUsers;
