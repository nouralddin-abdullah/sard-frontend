import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Award, ChevronRight, ListFilter, Trophy } from "lucide-react";
import { CompetitionStatus, useGetActiveCompetitions } from "../../hooks/competition/useGetCompetitions";
import { useGetRankings } from "../../hooks/novel/useGetRankings";
import Anchor from "../../ui/Anchor";
import Chip from "../../ui/Chip";
import ChipRow from "../../ui/ChipRow";
import Icon from "../../ui/Icon";
import SectionHeader from "../../ui/SectionHeader";
import { translateGenre } from "../../utils/translate-genre";
import HomeShelf from "../home/HomeShelf";
import { NEW_ARRIVALS_COUNT, TRENDING_PAGE_SIZE, rail } from "../home/home-composition";
import { novelTile } from "../home/tiles";

const TRENDING_SHOWN = 15;

/** A link card: an icon in a circle, a title and a line under it, and the chevron of a link that opens another page. */
const LinkCard = ({ href, icon, title, subtitle }) => (
  <li className="min-w-0">
    <Anchor
      href={href}
      className="relative flex min-h-18 items-center gap-3 rounded-card bg-surface-container py-3 ps-4 pe-3 state-layer"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={icon} size={20} className="text-on-surface" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span dir="auto" className="truncate text-start text-title-sm text-on-surface">
          {title}
        </span>
        <span className="line-clamp-2 text-body-sm text-on-surface-variant">{subtitle}</span>
      </span>
      <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
    </Anchor>
  </li>
);

/**
 * The app's browse links, as link cards: every novel (the catalogue at the end of this page, with its filters), the
 * leaderboard, and the competitions that are on (running or upcoming). A finished competition isn't here: the header
 * menu, the account sheet and the footer list those and the rules.
 */
const BrowseLinks = ({ catalogueId }) => {
  const { t } = useTranslation();
  const { activeCompetitions } = useGetActiveCompetitions();
  const status = (competition) =>
    competition.status === CompetitionStatus.Upcoming ? t("ui.shell.contests.upcoming") : t("ui.shell.contests.running");
  return (
    <ul aria-label={t("discover.links")} className="grid gap-3 md:grid-cols-2 lg:gap-4">
      <LinkCard
        href={`#${catalogueId}`}
        icon={ListFilter}
        title={t("discover.catalogue")}
        subtitle={t("discover.catalogueSubtitle")}
      />
      <LinkCard
        href="/leaderboard"
        icon={Trophy}
        title={t("discover.leaderboard.title")}
        subtitle={t("discover.leaderboard.subtitle")}
      />
      {activeCompetitions.map((competition) => (
        <LinkCard
          key={competition.id}
          href={`/contests/${competition.slug || competition.id}`}
          icon={Award}
          title={competition.name}
          subtitle={t("discover.competition", { status: status(competition) })}
        />
      ))}
    </ul>
  );
};

/** Every genre as a link chip (the bundled ten stand in until the API's list arrives, so they never fail). */
const GenreChips = ({ genres }) => {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={t("discover.genres")} />
      <ChipRow label={t("discover.genres")}>
        {genres.map((genre) => (
          <Chip key={genre.id ?? genre.slug} href={`/genre/${genre.slug}`}>
            {translateGenre(genre.name)}
          </Chip>
        ))}
      </ChipRow>
    </section>
  );
};

/**
 * Discover without a query (docs/design/page-inventory.md Phase 2A; the app's discover tab): the genres as link chips,
 * «الأكثر رواجًا», links (the catalogue, the leaderboard, the competitions that are on), «وصل حديثًا», then `children`: the catalogue of
 * every novel with its filters and sorting (what /search was before the redesign, and what /explore points to). The
 * shelves share their requests with the home page (same lists, same sizes); each loads, fails and retries on its own.
 */
const Browse = ({ genres, catalogueId, children }) => {
  const { t } = useTranslation();
  const trendingQuery = useGetRankings("Trending", TRENDING_PAGE_SIZE);
  const newQuery = useGetRankings("NewArrivals", NEW_ARRIVALS_COUNT);
  const trending = useMemo(() => rail(trendingQuery.data?.items, TRENDING_SHOWN), [trendingQuery.data]);
  const newArrivals = useMemo(() => rail(newQuery.data?.items, NEW_ARRIVALS_COUNT), [newQuery.data]);

  return (
    <div className="flex flex-col gap-7 lg:gap-10">
      <GenreChips genres={genres} />
      <HomeShelf
        title={t("discover.trending")}
        items={trending}
        loading={trendingQuery.isPending}
        error={trendingQuery.error}
        onRetry={() => trendingQuery.refetch()}
        renderItem={novelTile}
      />
      <BrowseLinks catalogueId={catalogueId} />
      <HomeShelf
        title={t("discover.newArrivals")}
        items={newArrivals}
        loading={newQuery.isPending}
        error={newQuery.error}
        onRetry={() => newQuery.refetch()}
        renderItem={novelTile}
      />
      {children}
    </div>
  );
};

export default Browse;
