import { useId, useState } from "react";
import { Ban, BookMarked, Globe, Lock, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  useFollowedReadingListsPages,
  useMyReadingListsPages,
  useUserReadingListsPages,
} from "../../hooks/reading-list/useProfileReadingLists";
import ListCover from "../../pages/profile/reading-list/ListCover";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import Pill from "../../ui/Pill";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatNumber } from "../../ui/format";
import CreateReadingListModal from "./CreateReadingListModal";

const GRID = "grid gap-3 sm:grid-cols-2 lg:gap-4";

/** One list, one link to it: its picture (its own, or its first covers), its name, privacy (hers) and counts. */
const ListCard = ({ list, showPrivacy }) => {
  const { t } = useTranslation();
  const novels = Number(list.novelsCount) || 0;
  const followers = Number(list.followersCount) || 0;
  return (
    <Anchor
      href={`/reading-list/${list.id}`}
      className="relative flex items-center gap-3 rounded-card bg-surface-container p-3 state-layer"
    >
      {/* The name follows: the picture adds nothing to the link's name. */}
      <span aria-hidden="true" className="shrink-0">
        <ListCover src={list.coverImageUrl} name={list.name} novels={list.previewNovels} className="w-20" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <bdi className="line-clamp-2 text-title-sm text-on-surface">{list.name}</bdi>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-on-surface-variant">
          {showPrivacy && (
            <Pill icon={list.isPublic ? Globe : Lock}>{list.isPublic ? t("readingLists.public") : t("readingLists.private")}</Pill>
          )}
          <span>{t("readingLists.novels", { count: novels })}</span>
          <span aria-hidden="true">·</span>
          <span>{t("readingLists.followers", { count: followers, formatted: formatNumber(followers) })}</span>
        </span>
      </span>
    </Anchor>
  );
};

/** The grid's shape while it loads. */
const ListsSkeleton = () => (
  <SkeletonRegion className={GRID}>
    {[0, 1, 2].map((index) => (
      <span key={index} className="flex items-center gap-3 rounded-card bg-surface-container p-3">
        <Skeleton className="size-20 shrink-0" />
        <span className="flex flex-1 flex-col gap-2">
          <Skeleton variant="text" className="w-3/4 text-title-sm" />
          <Skeleton variant="text" className="w-1/2 text-body-sm" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/** One section of lists: its h2 (and an action beside it), then loading, failure, empty or the lists with «عرض المزيد». */
const ListsSection = ({ title, action, query, empty, showPrivacy }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const lists = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];

  let body;
  if (query.isPending) body = <ListsSkeleton />;
  else if (query.isError && lists.length === 0) {
    body = <ErrorState error={query.error} message={t("profile.lists.loadFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  } else if (lists.length === 0) body = empty;
  else {
    body = (
      <>
        <ul aria-labelledby={headingId} className={GRID}>
          {lists.map((list) => (
            <li key={list.id} className="min-w-0">
              <ListCard list={list} showPrivacy={showPrivacy} />
            </li>
          ))}
        </ul>
        <LoadMore
          className="mt-4"
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={lists.length}
        />
      </>
    );
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-title-md text-on-surface lg:text-title-lg">
          {title}
        </h2>
        {action}
      </div>
      {body}
    </section>
  );
};

/**
 * The profile's reading lists tab, ?tab=reading-lists (docs/design/page-inventory.md Phase 3B; the app's lists tab):
 * on her own profile «قوائمي» (her lists, private ones marked, with «قائمة جديدة», which opens CreateReadingListModal,
 * a sheet) and «قوائم أتابعها»; on anyone else's, their public lists. Each list is a card linking to its page
 * (/reading-list/{id}, as before), 12 at a time with «عرض المزيد». A skeleton while they load, the error with a retry,
 * an empty state, and, on the profile of someone she blocked, why their lists are hidden with «إلغاء الحظر» (the API
 * lists none of theirs for her). The old prop (`username`), plus `own`, `name`, `blocked` and `onUnblock`.
 */
const Library = ({ username, own = false, name, blocked = false, onUnblock, unblocking = false }) => {
  const { t } = useTranslation();
  const [createOpen, setCreateOpen] = useState(false);
  const mine = useMyReadingListsPages({ enabled: own });
  const followed = useFollowedReadingListsPages({ enabled: own });
  const theirs = useUserReadingListsPages(username, { enabled: !own && !blocked });

  if (!own && blocked) {
    return (
      <div className="pt-4">
        <EmptyState
          icon={Ban}
          titleAs="h2"
          title={t("profile.block.listsTitle")}
          description={t("profile.block.listsMessage")}
          action={
            <Button variant="tonal" size="compact" loading={unblocking} onClick={onUnblock}>
              {t("profile.block.unblock")}
            </Button>
          }
        />
      </div>
    );
  }

  if (!own) {
    return (
      <div className="pt-4">
        <ListsSection
          title={t("profile.lists.theirs", { name })}
          query={theirs}
          empty={<EmptyState icon={BookMarked} title={t("profile.lists.emptyOtherTitle")} description={t("profile.lists.emptyOther")} />}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7 pt-4 lg:gap-10">
      <ListsSection
        title={t("profile.lists.mine")}
        showPrivacy
        query={mine}
        action={
          <Button variant="tonal" size="compact" icon={Plus} aria-haspopup="dialog" onClick={() => setCreateOpen(true)}>
            {t("profile.lists.create")}
          </Button>
        }
        empty={<EmptyState icon={BookMarked} title={t("profile.lists.emptyOwnTitle")} description={t("profile.lists.emptyOwn")} />}
      />
      <ListsSection
        title={t("profile.lists.followed")}
        query={followed}
        empty={<EmptyState icon={BookMarked} title={t("profile.lists.followedEmptyTitle")} description={t("profile.lists.followedEmpty")} />}
      />
      <CreateReadingListModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
};

export default Library;
