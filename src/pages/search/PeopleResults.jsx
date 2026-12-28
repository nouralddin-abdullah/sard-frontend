import { useTranslation } from "react-i18next";
import { UserRoundSearch } from "lucide-react";
import FollowToggle from "../../components/common/FollowToggle";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import MemberName from "../../ui/MemberName";
import Pill from "../../ui/Pill";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatCompact, formatNumber } from "../../ui/format";

// A row's hairline, inset to the text column (48 avatar + 12 gap = 60).
const DIVIDER =
  "relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-15 not-first:before:h-px not-first:before:bg-outline-variant";

const PeopleSkeleton = () => (
  <SkeletonRegion className="flex flex-col">
    {Array.from({ length: 5 }, (_, index) => (
      <span key={index} className="flex items-center gap-3 py-3">
        <Skeleton variant="avatar" className="size-12 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <Skeleton variant="text" className="w-1/2 text-title-sm" />
          <Skeleton variant="text" className="w-1/3 text-body-sm" />
          <Skeleton variant="text" className="w-2/5 text-label-md" />
        </span>
        <Skeleton className="h-10 w-20 shrink-0 rounded-full" />
      </span>
    ))}
  </SkeletonRegion>
);

/** A member found: avatar, name, @handle and counts as one link to the profile; the follow button outside it. */
const PersonRow = ({ person, me }) => {
  const { t } = useTranslation();
  const name = person.displayName?.trim() || person.userName;
  const followers = Number(person.followersCount) || 0;
  const novels = Number(person.novelsCount) || 0;
  const isMe = Boolean(me?.id) && me.id === person.id;
  return (
    <li className={`${DIVIDER} flex items-center gap-2`}>
      <Anchor
        href={`/profile/${encodeURIComponent(person.userName)}`}
        className="relative flex min-w-0 flex-1 items-center gap-3 rounded-input py-3 state-layer"
      >
        <Avatar src={person.profilePhoto} name={name} size={48} decorative frame={person.frame} />
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <MemberName name={name} badge={person.badge} className="max-w-full text-title-sm text-on-surface" />
          <bdi dir="ltr" className="max-w-full truncate text-body-sm text-on-surface-variant">
            @{person.userName}
          </bdi>
          <span className="text-label-md text-on-surface-variant">
            {t("discover.people.followers", { count: followers, formatted: formatCompact(followers) })}
            {" · "}
            {t("discover.novelCount", { count: novels, formatted: formatNumber(novels) })}
          </span>
        </span>
      </Anchor>
      <span className="shrink-0">
        {isMe ? (
          <Pill>{t("ui.supporter.you")}</Pill>
        ) : (
          <FollowToggle compact isFollowing={person.isFollowing} userId={person.id} />
        )}
      </span>
    </li>
  );
};

/**
 * The «أشخاص» tab: members whose name matches (GET /api/search/users, an infinite query), each a row with a follow
 * button at its end (her own row says «أنت»), then «عرض المزيد». A failure is an error with a retry, never "no one".
 */
const PeopleResults = ({ query, me, label }) => {
  const { t } = useTranslation();
  const pages = query.data?.pages ?? [];
  const people = pages.flatMap((page) => page?.items ?? []);
  const total = Number(pages[0]?.totalItemsCount);

  let body;
  if (query.isPending) body = <PeopleSkeleton />;
  else if (query.error && !people.length) {
    body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  } else if (!people.length) {
    body = (
      <EmptyState
        icon={UserRoundSearch}
        title={t("discover.empty.peopleTitle")}
        description={t("discover.empty.peopleMessage")}
      />
    );
  } else {
    body = (
      <>
        <ul aria-label={label} className="flex flex-col">
          {people.map((person) => (
            <PersonRow key={person.id} person={person} me={me} />
          ))}
        </ul>
        <LoadMore
          className="mt-4"
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={pages.length}
          loadedCount={people.length}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="flex min-h-12 items-center text-body-md text-on-surface-variant">
        {Number.isFinite(total) && people.length ? t("discover.people.count", { count: total, formatted: formatNumber(total) }) : ""}
      </p>
      {body}
    </div>
  );
};

export default PeopleResults;
