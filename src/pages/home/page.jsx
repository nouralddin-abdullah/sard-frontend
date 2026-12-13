import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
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
import { HOME_DESCRIPTION, HOME_TITLE, websiteJsonLd } from "../../utils/seo";
import { HOME_PATH } from "../../utils/site-routes";
import AboutSard from "./AboutSard";
import AllTimeList from "./AllTimeList";
import ContinueTile from "./ContinueTile";
import FeaturedHero from "./FeaturedHero";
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
  featured,
  picks,
  rail,
  trendingShelf,
} from "./home-composition";
import { novelTile } from "./tiles";

// The add-to-list sheets load only when someone asks for them (the home's first screen doesn't need their code).
const loadAuthSheet = () => import("../../components/common/AuthRequiredModal");
const loadListSheet = () => import("../../components/novel/AddNovelToReadingListModal");
const AuthRequiredModal = lazy(loadAuthSheet);
const AddNovelToReadingListModal = lazy(loadListSheet);
const prepareSheets = () => {
  loadAuthSheet();
  loadListSheet();
};

const continueKey = (item) => item.novelId;

/** «مختارات لك»: the mosaic of ten covers, its skeleton, or its error. Hidden when there is nothing to pick from. */
const Picks = ({ items, loading, error, onRetry }) => {
  const { t } = useTranslation();
  if (!items.length && !loading && !error) return null;
  let body;
  if (items.length) {
    body = (
      <PicksMosaic
        label={t("home.picks")}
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
 * hidden h1, «رواية الأسبوع المميزة», «مختارات لك», «أكمل القراءة» (members), «الأكثر رواجًا», «وصل حديثًا»,
 * «تصفّح حسب النوع» with three genre shelves, «الأعلى على الإطلاق» and «تعرّف على سرد». Each section loads, fails
 * and retries on its own; one that loaded empty is hidden, one that failed says so. Every novel is a real link.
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
  const hero = useMemo(() => featured(trending), [trending]);
  const reading = useMemo(() => continueReading(historyQuery.data?.items), [historyQuery.data]);
  const latestId = member ? reading[0]?.novelId : undefined;
  const recsQuery = useGetNovelRecommendations(latestId, RECOMMENDATIONS_COUNT, Boolean(latestId));

  // A failed recommendation request doesn't fail the picks: they fall back to the week's trending novels (a real
  // list), as in the app. The failure is logged.
  useEffect(() => {
    if (recsQuery.error) console.warn("Home: recommendations unavailable, the picks show trending novels", recsQuery.error);
  }, [recsQuery.error]);

  // The picks wait for what decides them: her reading (signed in) and the novels like the one she read last.
  const picksWaiting =
    trendingQuery.isLoading || (hasToken && (me.isLoading || historyQuery.isLoading)) || recsQuery.isLoading;
  const pickList = useMemo(() => {
    if (picksWaiting || !trending) return [];
    return picks({
      trending,
      recommended: (recsQuery.data ?? []).filter((novel) => novel.id !== latestId),
      reading: reading.map(continueKey),
      hero,
    });
  }, [picksWaiting, trending, recsQuery.data, latestId, reading, hero]);
  const trendingList = useMemo(
    () => (picksWaiting || !trending ? [] : trendingShelf({ trending, picks: pickList, hero })),
    [picksWaiting, trending, pickList, hero]
  );
  const newList = useMemo(() => rail(newQuery.data?.items, NEW_ARRIVALS_COUNT), [newQuery.data]);
  const allTimeList = useMemo(() => rail(allTimeQuery.data?.items, ALL_TIME_COUNT), [allTimeQuery.data]);

  // The add-to-list button: members get the list sheet, guests the sign-in sheet. Each sheet stays mounted once
  // opened, so it can close with its animation and give focus back to the button.
  const [sheet, setSheet] = useState({ kind: null, novel: null, opened: {} });
  const openSheet = useCallback(
    (novel) => {
      const kind = member ? "list" : "auth";
      setSheet((current) => ({ kind, novel, opened: { ...current.opened, [kind]: true } }));
    },
    [member]
  );
  const closeSheet = useCallback(() => setSheet((current) => ({ ...current, kind: null })), []);

  return (
    <>
      <PageMeta title={HOME_TITLE} description={HOME_DESCRIPTION} path={HOME_PATH} jsonLd={websiteJsonLd()} />
      <h1 className="sr-only">{t("home.h1")}</h1>

      <div className="flex flex-col gap-7 pt-6 lg:gap-10 lg:pt-8">
        <HomeBlock>
          <FeaturedHero
            novel={hero}
            loading={trendingQuery.isLoading}
            error={trendingQuery.error}
            onRetry={() => trendingQuery.refetch()}
            onAddToList={openSheet}
            onPrepareAddToList={prepareSheets}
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

      <Suspense fallback={null}>
        {sheet.opened.auth && (
          <AuthRequiredModal
            isOpen={sheet.kind === "auth"}
            onClose={closeSheet}
            action={t("home.featured.authAction")}
          />
        )}
        {sheet.opened.list && sheet.novel && (
          <AddNovelToReadingListModal
            isOpen={sheet.kind === "list"}
            onClose={closeSheet}
            novelId={sheet.novel.id}
            novelTitle={sheet.novel.title}
          />
        )}
      </Suspense>
    </>
  );
};

export default HomePage;
