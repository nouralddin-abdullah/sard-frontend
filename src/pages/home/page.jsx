import "../../locale/home";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Cookies from "js-cookie";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetNovelRecommendations } from "../../hooks/novel/useGetNovelRecommendations";
import { useGetRankings } from "../../hooks/novel/useGetRankings";
import { useGetReadingHistory } from "../../hooks/novel/useGetReadingHistory";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import SectionHeader from "../../ui/SectionHeader";
import PicksMosaic from "../../ui/novel/PicksMosaic";
import { HOME_DESCRIPTION, HOME_TITLE, organizationJsonLd, websiteJsonLd } from "../../utils/seo";
import { HOME_PATH } from "../../utils/site-routes";
import AboutSard from "./AboutSard";
import AllTimeList from "./AllTimeList";
import ContinueTile from "./ContinueTile";
import FeaturedToday from "./FeaturedToday";
import GenreSection from "./GenreSection";
import HomeBlock from "./HomeBlock";
import HomeShelf from "./HomeShelf";
import { PicksSkeleton } from "./HomeSkeletons";
import {
  ALL_TIME_COUNT,
  CONTINUE_COUNT,
  NEW_ARRIVALS_COUNT,
  RECOMMENDATIONS_COUNT,
  TRENDING_PAGE_SIZE,
  continueReading,
  dailyFeatured,
  featuredDay,
  featuredIds,
  newShelf,
  picks,
  rail,
  trendingShelf,
} from "./home-composition";
import { novelTile } from "./tiles";

const continueKey = (item) => item.novelId;

/**
 * «مختارات لك»: the mosaic of ten covers, its skeleton, or its error. Hidden when there is nothing to pick from. Its
 * first tall cover is the largest image on the first screen at most sizes (the home's LCP), so it loads at once with a
 * high priority (index.html's early script preloads it for a guest).
 */
const Picks = ({ items, loading, error, onRetry }) => {
  const { t } = useTranslation();
  if (!items.length && !loading && !error) return null;
  let body;
  if (items.length) {
    body = (
      <PicksMosaic
        label={t("home.picks")}
        priority
        items={items.map((novel) => ({ href: `/novel/${novel.slug}`, title: novel.title, coverUrl: novel.coverImageUrl }))}
      />
    );
  } else if (loading) body = <PicksSkeleton />;
  else body = <ErrorRetryPanel error={error} onRetry={onRetry} />;
  return (
    <section aria-labelledby="home-picks">
      <SectionHeader id="home-picks" title={t("home.picks")} />
      {body}
    </section>
  );
};

/**
 * The home page (docs/design/page-inventory.md Phase 1A; the app's home: lib/ui/features/home). In order: a visually
 * hidden h1, «مميزة اليوم» (six novels a day), «مختارات لك», «أكمل القراءة» (members), «الأكثر رواجًا», «وصل حديثًا»,
 * «تصفّح حسب النوع» with three genre shelves, «الأعلى على الإطلاق» and «تعرّف على سرد». Each section loads, fails and
 * retries on its own; one that loaded empty is hidden, one that failed says so. The shelves leave out the day's
 * featured novels. Every novel is a real link.
 */
const HomePage = () => {
  const { t } = useTranslation();
  const hasToken = Boolean(Cookies.get(TOKEN_KEY));
  const me = useGetLoggedInUser();
  const member = Boolean(me.data?.userName);

  const trendingQuery = useGetRankings("Trending", TRENDING_PAGE_SIZE);
  const newQuery = useGetRankings("NewArrivals", NEW_ARRIVALS_COUNT);
  const allTimeQuery = useGetRankings("AllTime", ALL_TIME_COUNT);
  const historyQuery = useGetReadingHistory(1, CONTINUE_COUNT + 2);

  const trending = trendingQuery.data?.items;
  const newArrivals = newQuery.data?.items;

  // «مميزة اليوم» waits for both lists it draws from; if one fails it features from the other.
  const featuredWaiting = trendingQuery.isLoading || newQuery.isLoading;
  const day = useMemo(() => featuredDay(), []);
  const featured = useMemo(
    () => (featuredWaiting ? [] : dailyFeatured({ trending: trending ?? [], newArrivals: newArrivals ?? [] }, day)),
    [featuredWaiting, trending, newArrivals, day]
  );
  const exclude = useMemo(() => featuredIds(featured), [featured]);
  // An error (with a retry) only when there is nothing to feature and a list failed: if one list loaded, its novels are
  // featured; if both loaded empty, the section says there is nothing yet.
  const featuredError = featured.length ? null : (trendingQuery.error ?? newQuery.error ?? null);

  const reading = useMemo(() => continueReading(historyQuery.data?.items), [historyQuery.data]);
  const latestId = member ? reading[0]?.novelId : undefined;
  const recsQuery = useGetNovelRecommendations(latestId, RECOMMENDATIONS_COUNT, Boolean(latestId));

  // A failed recommendation request doesn't fail the picks: they fall back to the week's trending novels (a real
  // list), as in the app. The failure is logged.
  useEffect(() => {
    if (recsQuery.error) console.warn("Home: recommendations unavailable, the picks show trending novels", recsQuery.error);
  }, [recsQuery.error]);

  // The picks wait for what decides them: the featured novels (left out), her reading (signed in) and the novels like
  // the one she read last.
  const picksWaiting =
    featuredWaiting || (hasToken && (me.isLoading || historyQuery.isLoading)) || recsQuery.isLoading;
  const pickList = useMemo(() => {
    if (picksWaiting || !trending) return [];
    return picks({
      trending,
      recommended: (recsQuery.data ?? []).filter((novel) => novel.id !== latestId),
      reading: reading.map(continueKey),
      exclude,
    });
  }, [picksWaiting, trending, recsQuery.data, latestId, reading, exclude]);
  const trendingList = useMemo(
    () => (picksWaiting || !trending ? [] : trendingShelf({ trending, picks: pickList, exclude })),
    [picksWaiting, trending, pickList, exclude]
  );
  const newList = useMemo(
    () => (featuredWaiting ? [] : newShelf({ newArrivals, exclude })),
    [featuredWaiting, newArrivals, exclude]
  );
  const allTimeList = useMemo(() => rail(allTimeQuery.data?.items, ALL_TIME_COUNT), [allTimeQuery.data]);

  return (
    <>
      {/* WebSite and Organization, as the SEO worker's home page (docs/seo/spa-followups.md §5e). */}
      <PageMeta
        title={HOME_TITLE}
        description={HOME_DESCRIPTION}
        path={HOME_PATH}
        jsonLd={[websiteJsonLd(), organizationJsonLd()]}
      />
      <h1 className="sr-only">{t("home.h1")}</h1>

      <div className="flex flex-col gap-7 pt-6 lg:gap-10 lg:pt-8">
        <HomeBlock>
          <FeaturedToday
            featured={featured}
            loading={featuredWaiting}
            error={featuredError}
            onRetry={() => {
              trendingQuery.refetch();
              newQuery.refetch();
            }}
          />
        </HomeBlock>

        <HomeBlock>
          <Picks
            items={pickList}
            loading={picksWaiting}
            error={trendingQuery.error}
            onRetry={() => trendingQuery.refetch()}
          />
        </HomeBlock>

        {hasToken && (me.isLoading || member) && (
          <HomeBlock deferred>
            <HomeShelf
              title={t("home.continue.title")}
              items={member ? reading : []}
              loading={me.isLoading || historyQuery.isLoading}
              error={historyQuery.error}
              onRetry={() => historyQuery.refetch()}
              renderItem={(item) => <ContinueTile key={item.novelId} item={item} />}
              progress
            />
          </HomeBlock>
        )}

        <HomeBlock deferred>
          <HomeShelf
            title={t("home.trending")}
            items={trendingList}
            loading={picksWaiting}
            error={trendingQuery.error}
            onRetry={() => trendingQuery.refetch()}
            renderItem={novelTile}
          />
        </HomeBlock>

        <HomeBlock deferred>
          <HomeShelf
            title={t("home.newArrivals")}
            items={newList}
            loading={newQuery.isLoading}
            error={newQuery.error}
            onRetry={() => newQuery.refetch()}
            renderItem={novelTile}
          />
        </HomeBlock>

        <HomeBlock deferred estimate={1400}>
          <GenreSection />
        </HomeBlock>

        <HomeBlock deferred estimate={900}>
          <AllTimeList
            items={allTimeList}
            loading={allTimeQuery.isLoading}
            error={allTimeQuery.error}
            onRetry={() => allTimeQuery.refetch()}
          />
        </HomeBlock>

        <HomeBlock deferred estimate={300}>
          <AboutSard />
        </HomeBlock>
      </div>
    </>
  );
};

export default HomePage;
