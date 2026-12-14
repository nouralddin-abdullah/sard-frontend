import { useId } from "react";
import { BookOpen, ChevronRight, NotebookPen, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetMyWorks } from "../../hooks/work/useGetMyWorks";
import { useGetUserWorks } from "../../hooks/work/useGetUserWorks";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Icon from "../../ui/Icon";
import LoadMore from "../../ui/LoadMore";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import CoverGrid from "../../ui/novel/CoverGrid";
import NovelTile from "../../ui/novel/NovelTile";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { WORKS_PAGE_SIZE } from "../../pages/profile/member/profile-state";

const STATUSES = ["Ongoing", "Completed", "Hiatus"];

/** The grid's shape while it loads. */
const WorksSkeleton = () => (
  <SkeletonRegion>
    <CoverGrid narrow>
      {Array.from({ length: 6 }, (_, index) => (
        <span key={index} className="flex flex-col gap-2">
          <Skeleton variant="cover" className="w-full" />
          <Skeleton variant="text" className="w-4/5 text-title-sm" />
          <Skeleton variant="text" className="w-1/2 text-body-sm" />
        </span>
      ))}
    </CoverGrid>
  </SkeletonRegion>
);

/** Her way to the studio, above her works (the app's StudioEntryRow): one link card. */
const StudioRow = () => {
  const { t } = useTranslation();
  return (
    <Anchor
      href="/dashboard/works"
      className="relative flex min-h-16 items-center gap-3 rounded-card bg-surface-container px-4 py-3 state-layer"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={NotebookPen} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-title-sm text-on-surface">{t("profile.works.studio")}</span>
        <span className="text-body-sm text-on-surface-variant">{t("profile.works.studioHint")}</span>
      </span>
      <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
    </Anchor>
  );
};

/**
 * The profile's works tab, ?tab=my-works (docs/design/page-inventory.md Phase 3B: a CoverGrid; the app's works tab):
 * the member's novels as tiles, each one <a href> to the novel with its status; 12 at a time with «عرض المزيد». On her
 * own profile, her works from the studio's list (GET /api/myworks: her hidden ones too, marked «مخفية»), the way to the
 * studio above them, and when she has none «ابدأ روايتك الأولى». Anyone else's: their published novels
 * (GET /api/myworks/user/{id}). A skeleton while they load, the error with a retry, an empty state. Same props as before.
 */
const MyNovels = ({ userId, isOwnProfile = false, name }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const ownQuery = useGetMyWorks({ pageSize: WORKS_PAGE_SIZE, enabled: isOwnProfile });
  const userQuery = useGetUserWorks({ userId, pageSize: WORKS_PAGE_SIZE, enabled: !isOwnProfile && Boolean(userId) });
  const query = isOwnProfile ? ownQuery : userQuery;
  const novels = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];

  const metaOf = (novel) => {
    if (isOwnProfile && novel.isDraft) return t("profile.works.hidden");
    return STATUSES.includes(novel.status) ? t(`ui.novel.status.${novel.status}`) : null;
  };

  let body;
  if (query.isPending) body = <WorksSkeleton />;
  else if (query.isError && novels.length === 0) {
    body = (
      <ErrorState error={query.error} message={t("profile.works.loadFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} />
    );
  } else if (novels.length === 0) {
    body = (
      <EmptyState
        icon={isOwnProfile ? NotebookPen : BookOpen}
        title={t("profile.works.emptyTitle")}
        description={isOwnProfile ? t("profile.works.emptyOwn") : t("profile.works.emptyOther")}
        action={
          isOwnProfile && (
            <Button href="/novel/create" size="compact" icon={Plus}>
              {t("profile.works.startFirst")}
            </Button>
          )
        }
      />
    );
  } else {
    body = (
      <div className="flex flex-col gap-6">
        {isOwnProfile && <StudioRow />}
        <CoverGrid narrow label={t("profile.works.heading", { name })}>
          {novels.map((novel) => (
            <NovelTile
              key={novel.id}
              href={`/novel/${encodeURIComponent(novel.slug)}`}
              title={novel.title}
              coverUrl={novel.coverImageUrl ?? novel.coverImage}
              meta={metaOf(novel)}
              sizes={COVER_SIZES.grid}
            />
          ))}
        </CoverGrid>
        <LoadMore
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={novels.length}
        />
      </div>
    );
  }

  return (
    <section aria-labelledby={headingId} className="pt-4">
      <h2 id={headingId} className="sr-only">
        {t("profile.works.heading", { name })}
      </h2>
      {body}
    </section>
  );
};

export default MyNovels;
