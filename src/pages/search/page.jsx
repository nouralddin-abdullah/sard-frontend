import "../../locale/discover";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PageMeta from "../../components/common/PageMeta";
import { useGetGenresList } from "../../hooks/genre/useGetGenreList";
import { useSearchNovels } from "../../hooks/search/useSearchNovels";
import { useSearchUsers } from "../../hooks/search/useSearchUsers";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Container from "../../ui/Container";
import SearchField from "../../ui/SearchField";
import SectionHeader from "../../ui/SectionHeader";
import Tabs from "../../ui/Tabs";
import { DESKTOP } from "../../ui/layout/breakpoints";
import { GENRES } from "../../utils/genreSections";
import Browse from "./Browse";
import NovelResults from "./NovelResults";
import PeopleResults from "./PeopleResults";
import { NO_FILTERS, searchArgs } from "./search-filters";

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;
const CATALOGUE_ID = "all-novels";

/**
 * /search, «اكتشف» (docs/design/page-inventory.md Phase 2A).
 *
 * - Without a query: the browse panel (genres, «الأكثر رواجًا», the leaderboard and competitions, «وصل حديثًا»), then
 *   «كل الروايات»: the catalogue of every novel with its filters and sorting, as /search was before (/explore 301s
 *   here). On desktop the search field has focus.
 * - With a query (?q=, or typed: it searches 300ms after typing stops, as before): the h1 «نتائج البحث عن: "…"», then two
 *   in-page tabs, روايات (NovelRows with the same filters and sorting) and أشخاص (members, with a follow button).
 *
 * As before, only ?q= is in the URL (Enter writes it); the filters, the sorting and the tab are the page's state, and
 * the results come page by page («عرض المزيد»). The tags are unchanged: noindex, follow (public/_headers says the same).
 */
const SearchPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryFromUrl = searchParams.get("q") || "";

  // `text` follows the field; `query` is what is searched (300ms after typing stops, at once on Enter).
  const [text, setText] = useState(queryFromUrl);
  const [query, setQuery] = useState(queryFromUrl.trim());
  const [urlQuery, setUrlQuery] = useState(queryFromUrl);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [tab, setTab] = useState("novels");
  const input = useRef(null);

  // A new ?q= (the header's search, back and forward) fills the field, as before.
  if (queryFromUrl !== urlQuery) {
    setUrlQuery(queryFromUrl);
    setText(queryFromUrl);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = text.trim();
      if (trimmed !== query) setQuery(trimmed);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, query]);

  // Discover opens with the field focused on desktop (on a phone the keyboard would cover the page); not over results.
  useEffect(() => {
    if (!queryFromUrl && window.matchMedia?.(DESKTOP).matches) input.current?.focus({ preventScroll: true });
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data: genres } = useGetGenresList();
  const { data: me } = useGetLoggedInUser();
  const novels = useSearchNovels({ query, ...searchArgs(filters), pageSize: PAGE_SIZE });
  const people = useSearchUsers({ query, pageSize: PAGE_SIZE, enabled: Boolean(query) && tab === "people" });

  const submit = (value) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setSearchParams({ q: trimmed });
    setQuery(trimmed); // Enter searches right away, without waiting for the debounce
  };

  const novelResults = (label, searching) => (
    <NovelResults
      query={novels}
      filters={filters}
      onFiltersChange={setFilters}
      genres={genres ?? GENRES}
      searching={searching}
      label={label}
    />
  );

  return (
    <>
      {/* Search results aren't pages for search engines; their links are still followed. */}
      <PageMeta
        title={queryFromUrl ? `نتائج البحث عن "${queryFromUrl}" | سرد` : "البحث في الروايات | سرد"}
        description="ابحث في روايات سرد وكتّابها."
        robots="noindex, follow"
      />

      <Container className="flex flex-col gap-7 pt-6 lg:gap-10 lg:pt-8">
        <header className="flex flex-col gap-3">
          <h1 className="text-headline-sm text-on-surface lg:text-headline-md">
            {query ? t("discover.resultsTitle", { query }) : t("discover.title")}
          </h1>
          <SearchField
            value={text}
            onChange={setText}
            onSubmit={submit}
            inputRef={input}
            className="w-full max-w-2xl"
          />
        </header>

        {query ? (
          <Tabs
            label={t("discover.tabs.label")}
            value={tab}
            onChange={setTab}
            items={[
              { value: "novels", label: t("discover.tabs.novels") },
              { value: "people", label: t("discover.tabs.people") },
            ]}
          >
            {(value) => (
              <div className="pt-3">
                {value === "novels" ? (
                  novelResults(t("discover.tabs.novels"), true)
                ) : (
                  <PeopleResults query={people} me={me} label={t("discover.tabs.people")} />
                )}
              </div>
            )}
          </Tabs>
        ) : (
          <Browse genres={genres ?? GENRES} catalogueId={CATALOGUE_ID}>
            {/* The browse links jump here: scroll-mt keeps its heading clear of the sticky header. */}
            <section id={CATALOGUE_ID} aria-labelledby={`${CATALOGUE_ID}-title`} className="scroll-mt-20">
              <SectionHeader id={`${CATALOGUE_ID}-title`} title={t("discover.catalogue")} />
              {novelResults(t("discover.catalogue"), false)}
            </section>
          </Browse>
        )}
      </Container>
    </>
  );
};

export default SearchPage;
