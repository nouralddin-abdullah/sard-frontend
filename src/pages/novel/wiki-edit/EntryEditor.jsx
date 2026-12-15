import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import PageMeta from "../../../components/common/PageMeta";
import { useGetSections } from "../../../hooks/entity/useGetCategories";
import { useDeleteEntity } from "../../../hooks/entity/useDeleteEntity";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Container from "../../../ui/Container";
import useLeaveGuard from "../../work/studio/useLeaveGuard";
import { wikiPath } from "../wiki/wiki";
import ArticlesSection from "./ArticlesSection";
import AttributesSection from "./AttributesSection";
import DetailsSection from "./DetailsSection";
import EditorHeader from "./EditorHeader";
import GallerySection from "./GallerySection";
import RelationshipsSection from "./RelationshipsSection";
import { duplicateRelations, knowsSides, relationshipItems } from "./entry-edit.js";
import { failureText } from "./failure";
import useWriteLock from "./useWriteLock";

/**
 * The entry editor with the entry loaded (docs/design/page-inventory.md Phase 5C; the studio layout): the header, then
 * the details, the attributes, the articles, the gallery and the relationships, each a section with its own saves
 * (DetailsSection, AttributesSection, ArticlesSection, GallerySection, RelationshipsSection). The page holds what they
 * share: one write at a time (useWriteLock: the API's entry update rewrites every row it read, so writes never
 * overlap), the unsaved changes of every part (leaving asks first: useLeaveGuard, by a link, Back or a reload), and the
 * entry's deletion (confirmed, by its name; afterwards the wiki takes this page's place in the history).
 */
const EntryEditor = ({ novelId, entityId, novel, entity, name, query }) => {
  const { t } = useTranslation();
  const [run, busy] = useWriteLock();
  const sectionsQuery = useGetSections(novelId);
  const deleteEntity = useDeleteEntity();
  const [dirtyParts, setDirtyParts] = useState({});
  const [askDelete, setAskDelete] = useState(false);
  const markDirty = useCallback(
    (part, value) => setDirtyParts((current) => (Boolean(current[part]) === Boolean(value) ? current : { ...current, [part]: Boolean(value) })),
    []
  );
  const leave = useLeaveGuard(Object.values(dirtyParts).some(Boolean));
  const refetch = useCallback(() => query.refetch(), [query]);

  // An entry linked twice with one other entry can't be saved by the API before backend #98 (its update fails with a
  // server error); one that says which side each relationship is on has the fix.
  const doubles = knowsSides(entity.relationships) ? [] : duplicateRelations(relationshipItems(entity.relationships, entityId));
  const doublesMessage = doubles.length
    ? t("wikiEditor.doublesSaveFailed", { name: doubles[0].otherName ?? t("wikiEditor.relationships.deletedEntry") })
    : null;

  const confirmDelete = () =>
    run("entry-delete", async () => {
      try {
        await deleteEntity.mutateAsync({ novelId, entityId });
      } catch (error) {
        toast.error(failureText(t, error, t("wikiEditor.deleteFailed")));
        return;
      }
      setAskDelete(false);
      toast.success(t("wikiEditor.deleted", { name }));
      leave.replaceWith(wikiPath(novelId));
    });

  const parts = { novelId, entityId, run, busy, onDirty: markDirty, refetch };

  return (
    <Container width="content" className="flex flex-col gap-10 pt-6 pb-16 lg:gap-12 lg:pt-8">
      <PageMeta title={t("wikiEditor.metaTitle", { name })} robots="noindex" />
      <EditorHeader
        novelId={novelId}
        entityId={entityId}
        novel={novel}
        entity={entity}
        sections={sectionsQuery.data?.sections}
        name={name}
        onDelete={() => setAskDelete(true)}
        deleting={busy === "entry-delete"}
        blocked={Boolean(busy)}
      />
      <DetailsSection
        {...parts}
        entity={entity}
        dataUpdatedAt={query.dataUpdatedAt}
        sections={sectionsQuery.data?.sections}
        refetchSections={() => sectionsQuery.refetch()}
        doublesMessage={doublesMessage}
      />
      <AttributesSection
        {...parts}
        attributes={entity.attributes}
        dataUpdatedAt={query.dataUpdatedAt}
        doublesMessage={doublesMessage}
      />
      <ArticlesSection {...parts} articles={Array.isArray(entity.articles) ? entity.articles : []} />
      <GallerySection {...parts} images={Array.isArray(entity.galleryImages) ? entity.galleryImages : []} />
      <RelationshipsSection {...parts} entity={entity} />

      <ConfirmDialog
        open={askDelete}
        onClose={() => setAskDelete(false)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "entry-delete"}
        title={t("wikiEditor.deleteTitle", { name })}
        message={t("wikiEditor.deleteMessage")}
        confirmLabel={t("wikiEditor.deleteConfirm")}
      />
      {leave.dialog}
    </Container>
  );
};

export default EntryEditor;
