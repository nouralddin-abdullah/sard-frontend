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
import { useNovelById } from "../../hooks/novel/useNovelById";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import LoadMore from "../../ui/LoadMore";
import PageHeader from "../../ui/PageHeader";
import { clip } from "../../utils/seo";
import { hasRealWikiName, isIndexableWikiListEntry } from "../../utils/wiki-pages";
import EntryPicture from "./wiki/EntryPicture";
import { ENTRY_GRID, EntryGridSkeleton, WikiNovelNotFound, WikiPageSkeleton } from "./wiki/WikiStates";
import {
  entryPath,
  sectionChanges,
  sectionIconId,
  sectionName,
  sectionNames,
  shownSection,
  wikiBreadcrumbs,
} from "./wiki/wiki";

const isMissing = (error) => error?.status === 404 || error?.status === 400;

/**
 * The wiki's head tags, as before the redesign and as the SEO worker decides for crawlers: the first entries' names in
 * the title, indexable once one entry is worth it (src/utils/wiki-pages.js), otherwise noindex, follow. (The same query
 * as the whole wiki's first 50 entries, so nothing extra is fetched for it.)
 */
const WikiMeta = ({ novelId }) => {
  const { data: allEntries } = useGetEntities(novelId, { section: null, pageSize: 50 });
  const wikiNames = (allEntries?.items || []).filter((e) => hasRealWikiName(e.name)).map((e) => e.name.trim());
  return (
    <PageMeta
      title={wikiNames.length ? `موسوعة الرواية: ${wikiNames.slice(0, 3).join("، ")} | سرد` : "موسوعة الرواية | سرد"}
      description={clip(wikiNames.length ? `موسوعة الرواية على سرد: ${wikiNames.join("، ")}.` : "موسوعة الرواية على سرد.")}
      path={`/novel/${novelId}/wikipedia`}
      robots={allEntries && !(allEntries.items || []).some(isIndexableWikiListEntry) ? "noindex, follow" : undefined}
    />
  );
};

/** One entry in the grid: its picture, its name and short description, all one link to the entry. */
const EntryCard = ({ novelId, entry }) => {
  const name = hasRealWikiName(entry.name) ? entry.name.trim() : null;
  const summary = String(entry.shortDescription ?? "").trim();
  return (
    <Anchor href={entryPath(novelId, entry.id)} className="group block min-w-0 rounded-input">
      <EntryPicture src={entry.imageUrl}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
        />
      </EntryPicture>
      <span className="mt-2 line-clamp-2 text-title-sm text-on-surface">
        <bdi>{name ?? entry.name}</bdi>
      </span>
      {summary && <span className="line-clamp-2 text-body-sm text-on-surface-variant">{summary}</span>}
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
 * A novel's wiki (docs/design/page-inventory.md Phase 2B): the trail سرد › {novel} › موسوعة الرواية, the h1 (as before
 * the redesign: the section shown, the first by default, or «موسوعة الرواية» while there is none), a line about the
 * wiki, the sections as chips, and the section's entries as a grid of cards, each a link to its page. The novel's
 * author («isOwner» from the API) gets «إضافة مدخل», «تعديل القسم» and «قسم جديد», which open sheets.
 * States: loading (a skeleton), the sections failing (an error with a retry), an empty wiki, an empty section, and a
 * novel that doesn't exist (noindex).
 */
const NovelWikipediaPage = () => {
  const { novelId } = useParams();
  const novelQuery = useNovelById(novelId);
  const sectionsQuery = useGetCategories(novelId);

  if (isMissing(novelQuery.error)) return <WikiNovelNotFound />;
  return (
    <>
      <WikiMeta novelId={novelId} />
      {sectionsQuery.isPending || novelQuery.isPending ? (
        <WikiPageSkeleton />
      ) : (
        <WikiContent novelId={novelId} novel={novelQuery.data ?? null} sectionsQuery={sectionsQuery} />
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
  const changes =
    selectedRow && typeof selectedRow === "object" && firstPage
      ? sectionChanges(selectedRow, firstPage.items ?? [], Number(firstPage.totalItemsCount))
      : null;
  // Which sheet is open: "newSection", "editSection" or "newEntry"; each renders from its first opening on. The section
  // being edited is kept as it was when the sheet opened, so a rename or a delete doesn't change the sheet as it closes.
  const [sheet, setSheet] = useState(null);
  const [opened, setOpened] = useState({});
  const [editing, setEditing] = useState(null);
  const openSheet = (name) => {
    if (name === "editSection") setEditing({ id: selectedRow?.id, name: selected, icon: selectedRow?.icon ?? null });
    setOpened((current) => ({ ...current, [name]: true }));
    setSheet(name);
  };
  const closeSheet = () => setSheet(null);

  const novelTitle = String(novel?.title ?? "").trim();
  const header = (
    <PageHeader
      breadcrumbs={wikiBreadcrumbs({ novel, novelId, home: t("wiki.home"), wiki: t("wiki.breadcrumb") })}
      title={selected || t("wiki.title")}
      description={novelTitle ? t("wiki.description", { title: novelTitle }) : t("wiki.descriptionNoNovel")}
      actions={
        isOwner &&
        selected && (
          <>
            <Button size="compact" icon={Plus} onClick={() => openSheet("newEntry")}>
              {t("wiki.add")}
            </Button>
            {changes?.editable && (
              <Button variant="tonal" size="compact" icon={Pencil} onClick={() => openSheet("editSection")}>
                {t("wiki.editSection")}
              </Button>
            )}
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
        <div className="flex items-center gap-2">
          <span id={chipsLabelId} className="sr-only">
            {t("wiki.sections")}
          </span>
          <ChoiceChips
            labelledBy={chipsLabelId}
            layout="scroll"
            value={selected}
            onChange={setChosen}
            options={options}
          />
          {isOwner && (
            <Button variant="tonal" size="compact" icon={FolderPlus} onClick={() => openSheet("newSection")} className="shrink-0">
              {t("wiki.newSection")}
            </Button>
          )}
        </div>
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
          sectionData={editing}
          sectionNames={names}
          changes={changes}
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
