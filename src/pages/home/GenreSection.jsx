import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Chip from "../../ui/Chip";
import ChipRow from "../../ui/ChipRow";
import SectionHeader from "../../ui/SectionHeader";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import { useGetGenreRankings } from "../../hooks/novel/useGetGenreRankings";
import { GENRES, getRandomGenreSections } from "../../utils/genreSections";
import { translateGenre } from "../../utils/translate-genre";
import { GENRE_SHELF_COUNT, rail } from "./home-composition";
import HomeShelf from "./HomeShelf";
import { novelTile } from "./tiles";

/** One genre's shelf: its ranking («الأفضل تقييمًا في الفانتازيا»), with «عرض الكل» to that genre's page in the same order. */
const GenreShelf = ({ genre, rankingType }) => {
  const { t } = useTranslation();
  const query = useGetGenreRankings(genre.slug, rankingType, GENRE_SHELF_COUNT);
  const items = useMemo(() => rail(query.data?.items, GENRE_SHELF_COUNT), [query.data]);
  const name = translateGenre(genre.name);
  return (
    <HomeShelf
      title={t(`home.genres.${rankingType}`, { genre: name })}
      as="h3"
      href={`/genre/${genre.slug}?sorting=${rankingType}`}
      items={items}
      loading={query.isPending}
      error={query.error}
      onRetry={() => query.refetch()}
      renderItem={novelTile}
    />
  );
};

/**
 * «تصفّح حسب النوع» (docs/design/page-inventory.md Phase 1A): every genre as a link chip, then three genre shelves: three
 * genres drawn at random (kept 15 minutes), each with its own ranking (rising, trending or top rated). The genres
 * never fail: the bundled ten stand in for the API's list.
 */
const GenreSection = () => {
  const { t } = useTranslation();
  const headingId = useId();
  const { data: genres } = useGetGenresList();
  const sections = useMemo(() => getRandomGenreSections(), []);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-7 lg:gap-10">
      <div>
        <SectionHeader id={headingId} title={t("home.genres.title")} />
        <ChipRow label={t("home.genres.list")}>
          {(genres ?? GENRES).map((genre) => (
            <Chip key={genre.id ?? genre.slug} href={`/genre/${genre.slug}`}>
              {translateGenre(genre.name)}
            </Chip>
          ))}
        </ChipRow>
      </div>
      {sections.map(({ genre, rankingType }) => (
        <GenreShelf key={`${genre.slug}-${rankingType}`} genre={genre} rankingType={rankingType} />
      ))}
    </section>
  );
};

export default GenreSection;
