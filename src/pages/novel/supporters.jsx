import "../../locale/discover";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { BookX, Gift } from "lucide-react";
import { useNovelDetails } from "../../hooks/novel/useNovelDetails";
import { useOldSlugRedirect } from "../../hooks/novel/useOldSlugRedirect";
import { useGetTopSupporters } from "../../hooks/novel/useGetTopSupporters";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import SupporterRow from "../../ui/SupporterRow";
import SupporterRowsSkeleton from "../../ui/SupporterRowsSkeleton";
import { novelWord } from "../../utils/seo";

const TOP = 100;
const novelPath = (slug) => `/novel/${encodeURIComponent(slug)}`;

/** The page's tags, as before the redesign: the novel's name in the title, noindex, follow. */
const SupportersMeta = ({ title }) => (
  <Helmet>
    <title>{`لوحة الداعمين - ${title || "رواية"} | سرد`}</title>
    <meta name="description" content={`لوحة الداعمين ل${novelWord(title)}${title || ""}`} />
    <meta name="robots" content="noindex, follow" />
  </Helmet>
);

/** The supporters themselves: up to a hundred ranked rows, a skeleton, an error with a retry, or none yet. */
const SupportersList = ({ novel, query, me }) => {
  const { t } = useTranslation();
  const supporters = Array.isArray(query.data) ? query.data : [];
  if (query.isPending) return <SupporterRowsSkeleton rows={8} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  if (supporters.length === 0) {
    return (
      <EmptyState
        icon={Gift}
        title={t("supporters.empty")}
        description={t("supporters.emptyMessage")}
        action={
          <Button variant="primary" size="compact" href={novelPath(novel.slug)}>
            {t("supporters.backToNovel")}
          </Button>
        }
      />
    );
  }
  return (
    <ol aria-label={t("supporters.list")}>
      {supporters.map((supporter, index) => (
        <SupporterRow
          key={supporter.userId ?? supporter.userName ?? index}
          rank={Number(supporter.rank) || index + 1}
          userName={supporter.userName}
          displayName={supporter.displayName}
          photo={supporter.profilePhoto}
          badge={supporter.badge}
          frame={supporter.frame}
          points={supporter.totalPointsGifted}
          gifts={supporter.totalGiftsCount}
          isMe={Boolean(me?.id) && me.id === supporter.userId}
        />
      ))}
    </ol>
  );
};

/**
 * A novel's top supporters (docs/design/page-inventory.md Phase 2A; the app's «داعمو الكاتب»): breadcrumbs سرد › {novel} ›
 * الداعمون, the h1 as before («لوحة الداعمين - "…"»), then the hundred who gave the most as ranked rows (rank by weight,
 * no medal colours, Lucide only), her own row marked. A novel that doesn't exist says so (noindex); a failure says so with
 * a retry, never "no supporters".
 */
const NovelSupportersPage = () => {
  const { t } = useTranslation();
  const { novelSlug } = useParams();
  const novelQuery = useNovelDetails(novelSlug);
  const novel = novelQuery.data;
  const supportersQuery = useGetTopSupporters(novel?.id, TOP);
  const { data: me } = useGetLoggedInUser();
  const missing = novelQuery.error?.status === 404 || novelQuery.error?.status === 400;
  // A renamed novel's old address goes to its current supporters page (§5a), like the novel page and its chapters.
  const renamed = useOldSlugRedirect({ slug: novelSlug, missing, subpage: "supporters" });

  if (missing && !renamed.checking) {
    return (
      <Container width="text" className="pt-6 lg:pt-8">
        <Helmet>
          <title>{t("supporters.notFoundTitle")}</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <EmptyState
          icon={BookX}
          titleAs="h1"
          title={t("supporters.notFound")}
          description={t("supporters.notFoundMessage")}
          action={
            <Button variant="primary" size="compact" href="/search">
              {t("supporters.discover")}
            </Button>
          }
        />
      </Container>
    );
  }

  return (
    <>
      <SupportersMeta title={novel?.title} />
      <Container width="text" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
        {novel ? (
          <PageHeader
            breadcrumbs={[
              { label: t("supporters.home"), href: "/" },
              { label: novel.title, href: novelPath(novel.slug) },
              { label: t("supporters.breadcrumb") },
            ]}
            title={t("supporters.title", { title: novel.title })}
            description={t("supporters.description")}
          />
        ) : (
          <SkeletonRegion className="flex flex-col gap-3">
            <Skeleton variant="text" className="w-1/3 text-body-sm" />
            <Skeleton variant="text" className="w-2/3 text-headline-sm lg:text-headline-md" />
            <Skeleton variant="text" lines={2} className="max-w-text text-body-lg" />
          </SkeletonRegion>
        )}
        <div>
          {novelQuery.error && !renamed.checking ? (
            <ErrorState error={novelQuery.error} onRetry={() => novelQuery.refetch()} retrying={novelQuery.isFetching} />
          ) : novel ? (
            <SupportersList novel={novel} query={supportersQuery} me={me} />
          ) : (
            <SupporterRowsSkeleton rows={8} />
          )}
        </div>
      </Container>
    </>
  );
};

export default NovelSupportersPage;
