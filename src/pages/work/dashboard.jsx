import "../../locale/studio";
import { useMemo, useState } from "react";
import { Plus, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import ProtectedRoute from "../../components/auth/protected-route";
import PageMeta from "../../components/common/PageMeta";
import WorkCard from "../../components/work/WorkCard";
import WorkEmptyState from "../../components/work/WorkEmptyState";
import WorkFilters from "../../components/work/WorkFilters";
import WorkSkeletonGrid from "../../components/work/WorkSkeletonGrid";
import { useGetMyWorks } from "../../hooks/work/useGetMyWorks";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import PageHeader from "../../ui/PageHeader";
import CoverGrid from "../../ui/novel/CoverGrid";
import { filterOptions, filterWorks } from "./studio/works-filter.js";

const PAGE_SIZE = 12;

/**
 * The writer studio's dashboard, /dashboard/works (docs/design/page-inventory.md Phase 5A; the app's «استوديو الكتابة»):
 * the h1 and «رواية جديدة» (primary), the filters (title, status chips), then her novels as a cover grid of WorkCards,
 * hidden ones included, the most recently updated first, with «عرض المزيد» for the next page. «ابدأ روايتك الأولى»
 * when she has none; a failure says so with a retry, never as an empty studio. The filters work on the novels loaded
 * (as before).
 */
const WorkDashboard = () => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const query = useGetMyWorks({ pageSize: PAGE_SIZE });

  const works = useMemo(() => query.data?.pages?.flatMap((page) => page?.items ?? []) ?? [], [query.data]);
  const options = useMemo(() => filterOptions(works), [works]);
  const chosen = options.includes(filter) ? filter : "all";
  const shown = useMemo(() => filterWorks(works, { filter: chosen, search }), [works, chosen, search]);

  let body;
  if (query.isPending) body = <WorkSkeletonGrid />;
  else if (query.isError && works.length === 0) {
    body = (
      <ErrorState
        error={query.error}
        message={t("studio.dashboard.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (works.length === 0) body = <WorkEmptyState />;
  else {
    body = (
      <>
        <WorkFilters
          options={options}
          filter={chosen}
          onFilterChange={setFilter}
          search={search}
          onSearchChange={setSearch}
          onRefresh={() => query.refetch()}
          refreshing={query.isRefetching && !query.isFetchingNextPage}
        />
        {shown.length === 0 ? (
          <EmptyState
            icon={SearchX}
            titleAs="h2"
            title={t("studio.dashboard.noMatchTitle")}
            description={t("studio.dashboard.noMatchMessage")}
            action={
              <Button
                variant="tonal"
                size="compact"
                onClick={() => {
                  setFilter("all");
                  setSearch("");
                }}
              >
                {t("studio.dashboard.showAll")}
              </Button>
            }
          />
        ) : (
          <CoverGrid label={t("studio.dashboard.list")}>
            {shown.map((work, index) => (
              <WorkCard key={work.id} work={work} priority={index < 3} />
            ))}
          </CoverGrid>
        )}
        <LoadMore
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={works.length}
        />
      </>
    );
  }

  return (
    <Container width="page" className="flex flex-col gap-6 pt-6 pb-16 lg:gap-8 lg:pt-8">
      <PageHeader
        title={t("studio.dashboard.title")}
        description={t("studio.dashboard.description")}
        actions={
          <Button href="/novel/create" icon={Plus} className="w-full sm:w-auto">
            {t("studio.dashboard.newNovel")}
          </Button>
        }
      />
      {body}
    </Container>
  );
};

const WorkDashboardPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title={t("studio.dashboard.metaTitle")} robots="noindex" />
      <ProtectedRoute>
        <WorkDashboard />
      </ProtectedRoute>
    </>
  );
};

export default WorkDashboardPage;
