import { useState } from "react";
import { UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetFollowersList } from "../../hooks/user/useGetFollowersList";
import { useGetFollowingList } from "../../hooks/user/useGetFollowingList";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import MemberName from "../../ui/MemberName";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import Tabs from "../../ui/Tabs";
import FollowToggle from "../common/FollowToggle";

const PAGE_SIZE = 20;

/** One member of the list: avatar (48), name and @username as one link to their profile, then follow (not on her own row). */
const MemberRow = ({ user, self }) => {
  const name = user.displayName?.trim() || user.userName;
  return (
    <li className="flex items-center gap-3 py-2">
      <Anchor
        href={`/profile/${encodeURIComponent(user.userName)}`}
        className="relative flex min-w-0 flex-1 items-center gap-3 rounded-input py-1 state-layer"
      >
        <Avatar src={user.profilePhoto} name={name} size={48} decorative frame={user.frame} />
        <span className="flex min-w-0 flex-col items-start">
          <MemberName name={name} badge={user.badge} className="max-w-full text-title-sm text-on-surface" />
          <span className="max-w-full truncate text-body-sm text-on-surface-variant">
            <bdi dir="ltr">@{user.userName}</bdi>
          </span>
        </span>
      </Anchor>
      {!self && <FollowToggle isFollowing={user.isFollowing} userId={user.userId} compact />}
    </li>
  );
};

/** One tab's list: loading, a failure with its retry, empty, or the members with «عرض المزيد». */
const FollowList = ({ query, tab, own, label }) => {
  const { t } = useTranslation();
  const { data: me } = useGetLoggedInUser();
  const members = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];

  if (query.isPending) {
    return (
      <SkeletonRegion className="flex flex-col gap-4 py-3">
        {[0, 1, 2, 3].map((row) => (
          <span key={row} className="flex items-center gap-3">
            <Skeleton variant="avatar" className="size-12" />
            <Skeleton variant="text" lines={2} className="w-40 text-body-md" />
          </span>
        ))}
      </SkeletonRegion>
    );
  }
  if (query.isError && members.length === 0) {
    return (
      <ErrorState
        error={query.error}
        message={t("profile.follows.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  if (members.length === 0) {
    return (
      <EmptyState
        icon={UsersRound}
        title={t(`profile.follows.${tab}EmptyTitle`)}
        description={own ? t(`profile.follows.${tab}EmptyOwn`) : t(`profile.follows.${tab}Empty`)}
      />
    );
  }
  return (
    <div className="py-2">
      <ul aria-label={label} className="flex flex-col">
        {members.map((user) => (
          <MemberRow key={user.userId} user={user} self={me?.id === user.userId} />
        ))}
      </ul>
      <LoadMore
        className="mt-2"
        hasMore={Boolean(query.hasNextPage)}
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError ? query.error : null}
        onLoadMore={() => query.fetchNextPage()}
        pagesLoaded={query.data?.pages.length ?? 1}
        loadedCount={members.length}
      />
    </div>
  );
};

/**
 * A member's followers and whom they follow (docs/design/page-inventory.md Phase 3B: FollowersModal as a sheet; the
 * app's follow lists): a bottom sheet on phones, a dialog from 768, titled with the member's name, with the two lists
 * as in-page tabs (their counts from the profile) and «عرض المزيد» for the next 20. Each member is a link to their
 * profile with a follow button (none on her own row). The same requests as before (GET /api/User/followers-list/{id}
 * and following-list/{id}); each list is asked for when its tab is first shown. The old props, plus `name` (the
 * sheet's title), `counts` ({ followers, following }) and `own` (the empty states' wording).
 */
const FollowersModal = ({ isOpen, onClose, userId, initialTab = "followers", name, counts, own = false }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState(initialTab);
  // Each opening starts on the tab that was asked for.
  const [lastOpen, setLastOpen] = useState(isOpen);
  if (isOpen !== lastOpen) {
    setLastOpen(isOpen);
    if (isOpen) setTab(initialTab);
  }
  // A list is asked for once its tab is shown, and kept while the sheet is closed.
  const [seen, setSeen] = useState({});
  if (isOpen && !seen[tab]) setSeen((current) => ({ ...current, [tab]: true }));

  const followers = useGetFollowersList(userId, PAGE_SIZE, Boolean(seen.followers));
  const following = useGetFollowingList(userId, PAGE_SIZE, Boolean(seen.following));
  const label = (value) => t(`profile.follows.${value}`);

  return (
    <Sheet open={Boolean(isOpen)} onClose={onClose} title={name || label(tab)} bodyClassName="pt-1">
      <Tabs
        label={t("profile.follows.tabs")}
        value={tab}
        onChange={setTab}
        items={[
          { value: "followers", label: label("followers"), count: counts?.followers },
          { value: "following", label: label("following"), count: counts?.following },
        ]}
      >
        {(value) => (
          <FollowList
            query={value === "followers" ? followers : following}
            tab={value}
            own={own}
            label={t("profile.follows.list", { tab: label(value) })}
          />
        )}
      </Tabs>
    </Sheet>
  );
};

export default FollowersModal;
