import "../../locale/studio";
import "../../locale/wiki";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import ProtectedRoute from "../../components/auth/protected-route";
import PageMeta from "../../components/common/PageMeta";
import { useGetEntity } from "../../hooks/entity/useGetEntity";
import { useSession } from "../../ui/layout/useSession";
import { hasRealWikiName } from "../../utils/wiki-pages";
import EntryEditor from "./wiki-edit/EntryEditor";
import { EditorLoadError, EditorNotFound, EditorSignIn, EditorSkeleton } from "./wiki-edit/EditorStates";
import { SECTION_PLACEHOLDER } from "./wiki-edit/entry-edit.js";
import { useWikiNovel } from "./wiki/useWikiNovel";
import { sameId } from "./wiki/wiki";

const isMissing = (error) => error?.status === 404 || error?.status === 400;

/**
 * The entry, for its novel's author: GET /api/novels/{novelId}/entities/{entityId} with her token (isOwner says whether
 * she wrote the novel). Anyone else, an entry that doesn't exist, one of another novel, a section's "_section_" row, or
 * a novel the API says isn't there, gets the same not-found state (noindex). A token the API no longer accepts asks
 * her to sign in again. A failure says why and offers a retry.
 */
const EntryEdit = ({ novelId, entityId }) => {
  const { t } = useTranslation();
  const query = useGetEntity(novelId, entityId);
  const session = useSession();
  const entity = query.data;
  const otherNovel = Boolean(entity?.novelId) && !sameId(entity.novelId, novelId);
  const { novel, missing } = useWikiNovel(novelId, otherNovel ? undefined : entity);

  if (query.isPending) return <EditorSkeleton />;
  if (isMissing(query.error) || (!query.error && !entity)) return <EditorNotFound novelId={novelId} />;
  if (query.error && !entity) return <EditorLoadError query={query} />;
  const sectionRow = String(entity.name ?? "").trimStart().startsWith(SECTION_PLACEHOLDER);
  if (otherNovel || missing || sectionRow) return <EditorNotFound novelId={novelId} />;
  if (!entity.isOwner) {
    if (session.loading) return <EditorSkeleton />;
    return session.user ? <EditorNotFound novelId={novelId} /> : <EditorSignIn />;
  }
  const name = hasRealWikiName(entity.name) ? entity.name.trim() : t("wikiEditor.untitledEntry");
  return <EntryEditor key={entity.id} novelId={novelId} entityId={entityId} novel={novel} entity={entity} name={name} query={query} />;
};

/**
 * The wiki entry editor (docs/design/page-inventory.md Phase 5C, the studio layout): /novel/:novelId/wikipedia/:entityId/edit.
 * Signed-in members only (a guest is sent to sign in and brought back), the novel's author only (EntryEdit). Never in
 * search: noindex in every state (and public/_headers says so before JavaScript runs).
 */
const EntityEditPage = () => {
  const { t } = useTranslation();
  const { novelId, entityId } = useParams();
  return (
    <>
      <PageMeta title={t("wikiEditor.metaTitleLoading")} robots="noindex" />
      <ProtectedRoute>
        <EntryEdit key={`${novelId}/${entityId}`} novelId={novelId} entityId={entityId} />
      </ProtectedRoute>
    </>
  );
};

export default EntityEditPage;
