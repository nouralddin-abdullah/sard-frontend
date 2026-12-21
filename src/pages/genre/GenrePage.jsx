import "../../locale/discover";
import { useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { BookOpen, Compass } from "lucide-react";
import { useGetGenreNovels } from "../../hooks/genre/useGetGenreNovels";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import Pagination from "../../ui/Pagination";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatNumber } from "../../ui/format";
import useMediaQuery, { scrollBehavior } from "../../ui/useMediaQuery";
import CoverGrid from "../../ui/novel/CoverGrid";
import NovelTile from "../../ui/novel/NovelTile";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { GENRES } from "../../utils/genreSections";
import {
  DEFAULT_SHARE_IMAGE,
  genreBreadcrumbJsonLd,
  genreCollectionJsonLd,
  genrePageDescription,
  genrePageIntro,
  genrePageTitle,
  genrePhrase,
} from "../../utils/seo";
import { novelPath } from "../novel/details/novel-page";
import { GenreMostRead, GenreShelves } from "./GenreLinks";
import { translateGenre } from "../../utils/translate-genre";
import {
  DEFAULT_SORTING,
  PAGE_SIZE,
  SORTINGS,
  completedFrom,
  emptyView,
  genreParams,
  pageFrom,
  sameParams,
} from "./genre-params";

const SITE_URL = "https://www.sardnovels.com";
const STATUS_VALUES = { all: null, ongoing: false, completed: true };
const statusKey = (completed) => (completed === true ? "completed" : completed === false ? "ongoing" : "all");

/** CoverGrid's columns at this width (3, 4 from sm, 5 from md, 6 from lg, 7 from xl): the first row loads at once. */
const useGridColumns = () => {
  const sm = useMediaQuery("(min-width: 40rem)");
  const md = useMediaQuery("(min-width: 48rem)");
  const lg = useMediaQuery("(min-width: 64rem)");
  const xl = useMediaQuery("(min-width: 80rem)");
  if (xl) return 7;
  if (lg) return 6;
  if (md) return 5;
  if (sm) return 4;
  return 3;
};

/** The grid while a page of novels loads: two rows of tiles, cover, two title lines and the author. */
const GridSkeleton = () => (
  <SkeletonRegion
    as="div"
    className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 md:gap-x-4 lg:grid-cols-6 xl:grid-cols-7 xl:gap-x-5"
  >
    {Array.from({ length: 14 }, (_, index) => (
      <span key={index} className="flex min-w-0 flex-col">
        <Skeleton variant="cover" />
        <Skeleton variant="text" lines={2} className="mt-2 text-title-sm" />
        <Skeleton variant="text" className="w-2/3 text-body-sm" />
      </span>
    ))}
  </SkeletonRegion>
);

/** An unknown genre: noindex (as before), its own h1, and the way back to the catalogue. */
const GenreNotFound = () => {
  const { t } = useTranslation();
  return (
    <Container className="pt-6 lg:pt-8">
      <Helmet>
        <title>{t("genrePage.meta.notFoundTitle")}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <EmptyState
        icon={Compass}
        titleAs="h1"
        title={t("genrePage.notFound.title")}
        description={t("genrePage.notFound.message")}
        action={
          <Button variant="primary" size="compact" href="/search">
            {t("genrePage.notFound.action")}
          </Button>
        }
      />
    </Container>
  );
};

/**
 * A genre's novels (docs/design/page-inventory.md Phase 2A; the app's genre screen): breadcrumbs (سرد › روايات {genre},
 * as the SEO worker's BreadcrumbList), the h1 (the genre's name, as before), the genre's tagline and its intro
 * (src/content/genre-pages.js, the worker's text), on the first page the sentence naming its most read novels, the sort
 * and status as chip rows, a CoverGrid of the page's novels, real page links that keep `sorting` and `completed`, then
 * the shelves the worker lists after its pages: the genre's newest novels and, on the first page, its complete ones
 * (GenreLinks.jsx).
 *
 * The state is the URL: ?page, ?sorting, ?completed (genre-params.js), written back without the defaults as before.
 * The title, description, canonical and robots are unchanged (tests/seo-meta.build.spec.js): page 2 onwards is its own
 * page in the default view; a sorted or filtered view canonicalizes to page 1; an empty genre is noindex, follow. The
 * share tags and structured data are the SEO worker's (docs/seo/spa-followups.md §2): the default share image with
 * summary_large_image, and once the novels are known the CollectionPage of this page's novels and the trail.
 */
const GenrePage = () => {
  const { t } = useTranslation();
  const { genreSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const columns = useGridColumns();

  const currentPage = pageFrom(searchParams.get("page"));
  const sorting = searchParams.get("sorting") || DEFAULT_SORTING;
  const isCompleted = completedFrom(searchParams.get("completed"));

  // The bundled genres name the page at once (same slugs and names as the API's); the API's list decides "not found".
  const { data: genres, isPending: isGenresPending } = useGetGenresList();
  const currentGenre = (genres ?? GENRES).find((genre) => genre.slug === genreSlug);

  const novelsQuery = useGetGenreNovels({
    genreSlug,
    pageNumber: currentPage,
    pageSize: PAGE_SIZE,
    sorting,
    isCompleted,
  });
  const { data: novelsData, isLoading, error } = novelsQuery;

  // The URL keeps only the view's parameters, without the defaults (as before: ?page=1, ?sorting=popular and anything
  // else are dropped), so the page links built from it carry nothing extra.
  useEffect(() => {
    const params = genreParams({ page: currentPage, sorting, completed: isCompleted });
    if (!sameParams(params, searchParams)) setSearchParams(params, { replace: true });
  }, [currentPage, sorting, isCompleted, searchParams, setSearchParams]);

  // A page link scrolls back to the top of the page (the old buttons did; a new ?page keeps the pathname).
  const previousPage = useRef(currentPage);
  useEffect(() => {
    if (previousPage.current !== currentPage) window.scrollTo({ top: 0, behavior: scrollBehavior() });
    previousPage.current = currentPage;
  }, [currentPage]);

  // A sort or status change starts again from page 1.
  const changeView = (next) => {
    setSearchParams(genreParams({ page: 1, sorting, completed: isCompleted, ...next }), { replace: true });
  };

  const genreLabel = currentGenre ? translateGenre(currentGenre.name) : genreSlug;
  const isDefaultView = sorting === DEFAULT_SORTING && isCompleted === null;
  const canonicalUrl = `${SITE_URL}/genre/${genreSlug}${isDefaultView && currentPage > 1 ? `?page=${currentPage}` : ""}`;
  // Same titles as the SEO worker's crawler page: page 2 onwards is its own page (filtered views are the first page).
  const metaPage = isDefaultView ? currentPage : 1;
  const metaTitle = genrePageTitle(genreLabel, metaPage);
  const metaDescription = genrePageDescription(genreLabel, metaPage, novelsData?.totalPages);
  // A genre with no novels yet has nothing for search to show.
  const isEmptyGenre = novelsData?.totalItemsCount === 0 && isDefaultView;

  if ((!isGenresPending && !currentGenre) || error?.status === 404) return <GenreNotFound />;

  const novels = novelsData?.items ?? [];
  const intro = genrePageIntro(genreLabel);
  const sortOptions = SORTINGS.map((value) => ({ value, label: t(`genrePage.sort.${value}`) }));
  const statusOptions = Object.keys(STATUS_VALUES).map((value) => ({ value, label: t(`genrePage.status.${value}`) }));

  let body;
  if (isLoading) body = <GridSkeleton />;
  else if (error) body = <ErrorState error={error} onRetry={() => novelsQuery.refetch()} retrying={novelsQuery.isFetching} />;
  else if (novels.length === 0) {
    // What is empty, in words («لا توجد روايات أكشن مكتملة في «الأفضل»»), and the one view that may have them.
    const empty = emptyView({ sorting, completed: isCompleted });
    const status = isCompleted === null ? "" : ` ${t(`genrePage.status.${statusKey(isCompleted)}`)}`;
    const novelsPhrase = `${genrePhrase(genreLabel)}${status}`;
    const sortLabel = t(`genrePage.sort.${sorting}`);
    const titles = {
      list: t("genrePage.empty.notInList", { novels: novelsPhrase, sort: sortLabel }),
      status: t("genrePage.empty.none", { novels: novelsPhrase }),
      genre: t("genrePage.empty.title"),
    };
    const descriptions = { list: t("genrePage.empty.listNote", { sort: sortLabel }), genre: t("genrePage.empty.message") };
    const nextLabel = empty.kind === "list" ? t(`genrePage.sort.${DEFAULT_SORTING}`) : t("genrePage.status.all");
    body = (
      <EmptyState
        icon={BookOpen}
        title={titles[empty.kind]}
        description={descriptions[empty.kind]}
        action={
          empty.next && (
            <Button variant="primary" size="compact" onClick={() => changeView(empty.next)}>
              {t("genrePage.empty.show", { option: nextLabel })}
            </Button>
          )
        }
      />
    );
  } else {
    body = (
      <>
        <CoverGrid label={t("genrePage.list", { genre: genreLabel })}>
          {novels.map((novel, index) => (
            <NovelTile
              key={novel.id}
              href={novelPath(novel.slug)}
              title={novel.title}
              coverUrl={novel.coverImageUrl}
              meta={novel.author?.displayName}
              sizes={COVER_SIZES.grid}
              // The first row is on the first screen: it loads at once; the rest waits until scrolled near.
              loading={index < columns ? "eager" : "lazy"}
              reserveTitle
            />
          ))}
        </CoverGrid>
        <Pagination page={currentPage} totalPages={novelsData?.totalPages} className="mt-10" />
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="robots" content={isEmptyGenre ? "noindex, follow" : "index, follow"} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:site_name" content={t("genrePage.meta.siteName")} />
        <meta property="og:image" content={DEFAULT_SHARE_IMAGE} />
        <meta property="og:locale" content="ar_AR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={metaTitle} />
        <meta name="twitter:description" content={metaDescription} />
        <meta name="twitter:image" content={DEFAULT_SHARE_IMAGE} />
        {/* Both once the novels are known, in the worker's order (Helmet moves a changed script to the end). */}
        {novelsData && (
          <script type="application/ld+json">
            {JSON.stringify(
              genreCollectionJsonLd({
                label: genreLabel,
                url: canonicalUrl,
                description: metaDescription,
                totalItems: novelsData.totalItemsCount ?? 0,
                offset: (currentPage - 1) * PAGE_SIZE,
                novels,
              })
            )}
          </script>
        )}
        {novelsData && (
          <script type="application/ld+json">{JSON.stringify(genreBreadcrumbJsonLd(genreLabel, genreSlug))}</script>
        )}
      </Helmet>

      <Container className="flex flex-col gap-7 pt-6 lg:gap-8 lg:pt-8">
        <div className="flex flex-col gap-3">
          <PageHeader
            breadcrumbs={[
              { label: t("genrePage.home"), href: "/" },
              { label: t("genrePage.breadcrumb", { genre: genreLabel }) },
            ]}
            title={genreLabel}
            description={currentGenre?.description}
          />
          {intro && <p className="max-w-text text-body-md text-on-surface-variant">{intro}</p>}
          {currentPage === 1 && <GenreMostRead genreSlug={genreSlug} genreLabel={genreLabel} />}
        </div>

        <div className="flex flex-col gap-4">
          <ChoiceChips
            label={t("genrePage.sortLabel")}
            layout="scroll"
            options={sortOptions}
            value={SORTINGS.includes(sorting) ? sorting : DEFAULT_SORTING}
            onChange={(value) => changeView({ sorting: value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <ChoiceChips
              label={t("genrePage.statusLabel")}
              options={statusOptions}
              value={statusKey(isCompleted)}
              onChange={(value) => changeView({ completed: STATUS_VALUES[value] })}
            />
            {novelsData?.totalItemsCount > 0 && !error && (
              <p className="text-body-md text-on-surface-variant">
                {t("genrePage.count", {
                  count: Number(novelsData.totalItemsCount) || 0,
                  formatted: formatNumber(novelsData.totalItemsCount ?? 0),
                })}
              </p>
            )}
          </div>
        </div>

        <div>{body}</div>

        {!isLoading && (
          <GenreShelves
            genreSlug={genreSlug}
            genreLabel={genreLabel}
            listed={novels}
            showComplete={currentPage === 1 && isCompleted === null}
          />
        )}
      </Container>
    </>
  );
};

export default GenrePage;
