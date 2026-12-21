import "../../locale/wiki";
import { useId, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BookMarked, FolderPlus, Pencil, Plus } from "lucide-react";
import CreateCategoryModal from "../../components/novel/CreateCategoryModal";
import CreateEntityModal from "../../components/novel/CreateEntityModal";
import PageMeta from "../../components/common/PageMeta";
import { DEFAULT_ICON_COMPONENT, ICON_COMPONENTS } from "../../constants/category-icons";
import { useGetCategories } from "../../hooks/entity/useGetCategories";
import { useGetEntities, useGetSectionEntries } from "../../hooks/entity/useGetEntities";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import PageHeader from "../../ui/PageHeader";
import {
  SITE_URL,
  clip,
  namedWikiEntries,
  novelPagePath,
  novelWord,
  wikiHeading,
  wikiJsonLd,
  wikiPageDescription,
  wikiPageTitle,
} from "../../utils/seo";
import { hasRealWikiName, isIndexableWikiListEntry } from "../../utils/wiki-pages";
import EntryPicture from "./wiki/EntryPicture";
import { useWikiNovel } from "./wiki/useWikiNovel";
import { ENTRY_GRID, EntryGridSkeleton, WikiNovelNotFound, WikiPageSkeleton } from "./wiki/WikiStates";
import {
  entryName,
  entryPath,
  sectionChanges,
  sectionIconId,
  sectionName,
  sectionNames,
  shownSection,
  wikiBreadcrumbs,
  wikiPath,
} from "./wiki/wiki";

// The entries the head tags read, as the SEO worker reads them (WIKI_LIST_SIZE; the API's largest page).
const META_ENTRIES = 100;

/**
 * The wiki's head tags, as before the redesign and as the SEO worker decides for crawlers: the first entries' names in
 * the title, indexable once one of the first 100 entries is worth it (src/utils/wiki-pages.js; the worker reads as
 * many), otherwise noindex, follow. The canonical's id is in lower case, as the worker writes it. When the wiki or its
 * entries can't be read (failed): noindex and no canonical, as the novel's and the reader's error states
 * (docs/seo/spa-followups.md §1a). Once the novel is known (useWikiNovel: the API's answer, or a novel the app holds),
 * the title, description and structured data are the worker's, which names the novel (src/utils/seo.js: wikiPageTitle,
 * wikiPageDescription, wikiJsonLd; docs/seo/spa-followups.md §2); without it, the entries' names as before.
 */
const WikiMeta = ({ novelId, novel, failed }) => {
  const { data: allEntries, isError } = useGetEntities(novelId, { section: null, pageSize: META_ENTRIES });
  if (failed || (isError && !allEntries)) return <PageMeta title="موسوعة الرواية | سرد" robots="noindex" />;
  const robots = allEntries && !(allEntries.items || []).some(isIndexableWikiListEntry) ? "noindex, follow" : undefined;
  if (novel?.title) {
    const entries = namedWikiEntries(allEntries?.items);
    const description = wikiPageDescription(novel.title, entries);
    const url = `${SITE_URL}${wikiPath(novelId)}`;
    const novelUrl = `${SITE_URL}${novelPagePath(novel.slug)}`;
    return (
      <PageMeta
        title={wikiPageTitle(novel.title)}
        description={description}
        path={wikiPath(novelId)}
        robots={robots}
        jsonLd={allEntries ? wikiJsonLd({ novelTitle: novel.title, novelUrl, url, description, entries }) : undefined}
      />
    );
  }
  const wikiNames = (allEntries?.items || []).filter((e) => hasRealWikiName(e.name)).map((e) => e.name.trim());
  return (
    <PageMeta
      title={wikiNames.length ? `موسوعة الرواية: ${wikiNames.slice(0, 3).join("، ")} | سرد` : "موسوعة الرواية | سرد"}
      description={clip(wikiNames.length ? `موسوعة الرواية على سرد: ${wikiNames.join("، ")}.` : "موسوعة الرواية على سرد.")}
      path={wikiPath(novelId)}
      robots={robots}
    />
  );
};

/**
 * One entry in the grid: its picture, its name (a placeholder name such as «.» reads «مدخل بلا اسم», as on its page) and
 * short description, all one link to the entry. Hovering shades the picture, as the novel page's wiki tab does. Long
 * words break rather than lose their start.
 */
const EntryCard = ({ novelId, entry }) => {
  const summary = String(entry.shortDescription ?? "").trim();
  return (
    <Anchor href={entryPath(novelId, entry.id)} className="group block min-w-0 rounded-input">
      <EntryPicture src={entry.imageUrl} hover />
      <span className="mt-2 line-clamp-2 break-words text-title-sm text-on-surface">
        <bdi>{entryName(entry)}</bdi>
      </span>
      {summary && <span className="line-clamp-2 break-words text-body-sm text-on-surface-variant">{summary}</span>}
    </Anchor>
  );
};

/**
 * The entries of the section shown: the grid of cards (2 columns on a phone up to 6 on a wide screen), «عرض المزيد»
 * past the first 50, a skeleton while they load, an error with a retry (never "no entries" for a failure), or a word
 * that the section is empty (with «إضافة مدخل» for the author).
 */
const SectionEntries = ({ novelId, section, query, isOwner, onAdd }) => {
  const { t } = useTranslation();
  const pages = query.data?.pages ?? [];
  const entries = pages.flatMap((page) => page?.items ?? []);
  const label = t("wiki.entries", { section });

  if (query.isPending) return <EntryGridSkeleton label={label} />;
  if (query.isError && pages.length === 0) {
    return <ErrorState error={query.error} message={t("wiki.loadError")} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  }
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={BookMarked}
        title={t("wiki.empty.section")}
        description={isOwner ? t("wiki.empty.ownerSectionMessage", { section }) : undefined}
        action={
          isOwner && (
            <Button size="compact" icon={Plus} onClick={onAdd}>
              {t("wiki.add")}
            </Button>
          )
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <ul aria-label={label} className={ENTRY_GRID}>
        {entries.map((entry) => (
          <li key={entry.id} className="min-w-0">
            <EntryCard novelId={novelId} entry={entry} />
          </li>
        ))}
      </ul>
      <LoadMore
        hasMore={Boolean(query.hasNextPage)}
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError ? query.error : null}
        onLoadMore={() => query.fetchNextPage()}
        pagesLoaded={pages.length}
        loadedCount={entries.length}
      />
    </div>
  );
};

/**
 * A novel's wiki (docs/design/page-inventory.md Phase 2B): the trail سرد › {novel} › موسوعة الرواية, the h1 «موسوعة
 * رواية {novel}» (wikiHeading, as the SEO worker's; «موسوعة الرواية» while the novel isn't known), never the section
 * shown (a section is often «غلاف»), a line about the wiki, the sections as chips (the one shown is the chip pressed),
 * and the section's entries as a grid of cards, each a link to its page. The novel's author («isOwner» from the API)
 * gets «إضافة مدخل», «تعديل القسم» and «قسم جديد», which open sheets.
 * The novel's name for the trail comes with the sections (or from a novel the app already holds; useWikiNovel), never
 * from a request of its own, which would count a novel view.
 * States: loading (a skeleton), the sections failing (an error with a retry), an empty wiki, an empty section, and a
 * novel the API says doesn't exist (noindex).
 */
const NovelWikipediaPage = () => {
  const { novelId } = useParams();
  const sectionsQuery = useGetCategories(novelId);
  const { novel, missing } = useWikiNovel(novelId, sectionsQuery.data);

  if (missing) return <WikiNovelNotFound />;
  return (
    <>
      <WikiMeta novelId={novelId} novel={novel} failed={sectionsQuery.isError} />
      {sectionsQuery.isPending ? (
        <WikiPageSkeleton />
      ) : (
        <WikiContent novelId={novelId} novel={novel} sectionsQuery={sectionsQuery} />
      )}
    </>
  );
};

const WikiContent = ({ novelId, novel, sectionsQuery }) => {
  const { t } = useTranslation();
  const chipsLabelId = useId();
  const sections = sectionsQuery.data?.sections ?? [];
  const isOwner = Boolean(sectionsQuery.data?.isOwner);
  const names = sectionNames(sections);
  const [chosen, setChosen] = useState(null);
  const selected = shownSection(names, chosen);
  const selectedRow = sections.find((section) => sectionName(section) === selected);
  const entriesQuery = useGetSectionEntries(novelId, selected);
  const firstPage = entriesQuery.data?.pages?.[0];
  // What may change of the section shown, from its first entries; unknown (null) while they load or refresh (a write
  // just made, another tab), so a stale "empty" never allows a rename. The sheet asks the API again before writing.
  const changes =
    selectedRow && typeof selectedRow === "object" && firstPage && !entriesQuery.isFetching
      ? sectionChanges(selectedRow, firstPage.items ?? [], Number(firstPage.totalItemsCount))
      : null;
  // Which sheet is open: "newSection", "editSection" or "newEntry"; each renders from its first opening on. The section
  // being edited is kept as it was when the sheet opened (with what it allowed then), so a rename or a delete doesn't
  // change the sheet as it closes.
  const [sheet, setSheet] = useState(null);
  const [opened, setOpened] = useState({});
  const [editing, setEditing] = useState(null);
  const openSheet = (name) => {
    if (name === "editSection") {
      setEditing({ section: { id: selectedRow?.id, name: selected, icon: selectedRow?.icon ?? null }, changes });
    }
    setOpened((current) => ({ ...current, [name]: true }));
    setSheet(name);
  };
  const closeSheet = () => setSheet(null);

  const novelTitle = String(novel?.title ?? "").trim();
  const header = (
    <PageHeader
      breadcrumbs={wikiBreadcrumbs({ novel, novelId, home: t("wiki.home"), wiki: t("wiki.breadcrumb") })}
      title={novelTitle ? wikiHeading(novelTitle) : t("wiki.title")}
      description={novelTitle ? t("wiki.description", { novel: `${novelWord(novelTitle)}${novelTitle}` }) : t("wiki.descriptionNoNovel")}
      actions={
        // The author's actions on the section shown, then «قسم جديد»; under the h1 on a phone (wrapping), at the end of
        // its row from lg. «تعديل القسم» waits (a spinner) while the section's entries load or refresh.
        isOwner &&
        selected && (
          <>
            <Button size="compact" icon={Plus} onClick={() => openSheet("newEntry")}>
              {t("wiki.add")}
            </Button>
            {typeof selectedRow === "object" && !entriesQuery.isError && (
              <Button
                variant="tonal"
                size="compact"
                icon={Pencil}
                loading={!changes}
                onClick={() => openSheet("editSection")}
              >
                {t("wiki.editSection")}
              </Button>
            )}
            <Button variant="tonal" size="compact" icon={FolderPlus} onClick={() => openSheet("newSection")}>
              {t("wiki.newSection")}
            </Button>
          </>
        )
      }
    />
  );

  let body;
  if (sectionsQuery.isError) {
    body = (
      <ErrorState
        error={sectionsQuery.error}
        message={t("wiki.loadError")}
        onRetry={() => sectionsQuery.refetch()}
        retrying={sectionsQuery.isFetching}
      />
    );
  } else if (names.length === 0) {
    body = (
      <EmptyState
        icon={BookMarked}
        title={isOwner ? t("wiki.empty.ownerWiki") : t("wiki.empty.wiki")}
        description={isOwner ? t("wiki.empty.ownerWikiMessage") : t("wiki.empty.wikiMessage")}
        action={
          isOwner && (
            <Button size="compact" icon={FolderPlus} onClick={() => openSheet("newSection")}>
              {t("wiki.newSection")}
            </Button>
          )
        }
      />
    );
  } else {
    const options = names.map((name) => {
      const row = sections.find((section) => sectionName(section) === name);
      return { value: name, label: name, icon: ICON_COMPONENTS[sectionIconId(row)] ?? DEFAULT_ICON_COMPONENT };
    });
    body = (
      <>
        <span id={chipsLabelId} className="sr-only">
          {t("wiki.sections")}
        </span>
        <ChoiceChips labelledBy={chipsLabelId} layout="scroll" value={selected} onChange={setChosen} options={options} />
        <SectionEntries
          novelId={novelId}
          section={selected}
          query={entriesQuery}
          isOwner={isOwner}
          onAdd={() => openSheet("newEntry")}
        />
      </>
    );
  }

  return (
    <>
      <Container className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
        {header}
        {body}
      </Container>

      {isOwner && opened.newSection && (
        <CreateCategoryModal
          isOpen={sheet === "newSection"}
          onClose={closeSheet}
          novelId={novelId}
          sectionNames={names}
          onSaved={setChosen}
        />
      )}
      {isOwner && opened.editSection && editing && (
        <CreateCategoryModal
          isOpen={sheet === "editSection"}
          onClose={closeSheet}
          novelId={novelId}
          editMode
          sectionData={editing.section}
          sectionNames={names}
          changes={editing.changes}
          onSaved={setChosen}
          onDeleted={() => setChosen(null)}
        />
      )}
      {isOwner && opened.newEntry && selected && (
        <CreateEntityModal
          isOpen={sheet === "newEntry"}
          onClose={closeSheet}
          categoryName={selected}
          categoryIcon={sectionIconId(selectedRow) ?? "users"}
          novelId={novelId}
        />
      )}
    </>
  );
};

export default NovelWikipediaPage;
