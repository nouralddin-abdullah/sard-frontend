import { useId } from "react";
import { Compass, Drama, Ghost, Heart, Laugh, Rocket, Search, Swords, WandSparkles, Zap } from "lucide-react";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import SectionHeader from "../../ui/SectionHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { translateGenre } from "../../utils/translate-genre";
import { GENRES } from "./content";

// Each genre's icon, as before; a genre without one gets the compass.
const GENRE_ICONS = {
  romance: Heart,
  action: Swords,
  fantasy: WandSparkles,
  "science-fiction": Rocket,
  mystery: Search,
  thriller: Zap,
  drama: Drama,
  comedy: Laugh,
  horror: Ghost,
  adventure: Compass,
};

const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 lg:gap-4";

/**
 * «استكشف حسب النوع»: every genre (GET /api/genre, or the site's own list when it fails) as a whole-card link to its
 * page, with its icon, name and description, then the way to search for anything else.
 */
const GenreCards = () => {
  const id = useId();
  const { data: genres, isPending } = useGetGenresList();
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={GENRES.title} className="mb-1" />
      <p className="mb-4 max-w-text text-body-lg text-on-surface-variant">{GENRES.lead}</p>
      {isPending ? (
        <SkeletonRegion className={GRID}>
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-40" />
          ))}
        </SkeletonRegion>
      ) : (
        <ul className={GRID}>
          {(genres ?? []).map((genre) => (
            <li key={genre.id ?? genre.slug} className="min-w-0">
              <Anchor
                href={`/genre/${genre.slug}`}
                className="relative flex h-full flex-col items-center gap-3 rounded-card bg-surface-container p-4 text-center state-layer lg:p-5"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                  <Icon icon={GENRE_ICONS[genre.slug] ?? Compass} size={24} className="text-on-surface" />
                </span>
                <span className="text-title-sm text-on-surface">{translateGenre(genre.name)}</span>
                {genre.description && (
                  <span className="line-clamp-2 text-body-sm text-on-surface-variant">{genre.description}</span>
                )}
              </Anchor>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-col items-start gap-3 rounded-card bg-surface-container p-4 md:flex-row md:items-center md:justify-between lg:p-5">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-title-md text-on-surface">{GENRES.searchTitle}</p>
          <p className="text-body-md text-on-surface-variant">{GENRES.searchText}</p>
        </div>
        <Button href="/search" variant="outlined" icon={Search} className="w-full shrink-0 md:w-auto">
          {GENRES.search}
        </Button>
      </div>
    </section>
  );
};

export default GenreCards;
