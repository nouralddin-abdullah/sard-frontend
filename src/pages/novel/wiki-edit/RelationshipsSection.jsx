import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, EllipsisVertical, Link2, Plus, SquarePen, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AddRelationshipModal from "../../../components/novel/AddRelationshipModal";
import EditRelationshipModal from "../../../components/novel/EditRelationshipModal";
import { useAddRelationship } from "../../../hooks/entity/useAddRelationship";
import { useDeleteRelationship } from "../../../hooks/entity/useDeleteRelationship";
import { fetchEntity } from "../../../hooks/entity/useGetEntity";
import { useUpdateRelationship } from "../../../hooks/entity/useUpdateRelationship";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import { entryPath } from "../wiki/wiki";
import EditorSection from "./EditorSection";
import { duplicateRelations, linkedWith, relationshipItems, relationshipOutcome, relationshipPatch } from "./entry-edit.js";
import { failureText, withMessage } from "./failure";

// A row's hairline, inset to the text column (start padding 16 + avatar 48 + gap 12).
const DIVIDER =
  "relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-19 not-first:before:h-px not-first:before:bg-outline-variant";

/**
 * «العلاقات» of the entry editor (docs/design/page-inventory.md Phase 5C): each relationship from this entry's side
 * (the other entry, linked; what it is to this one, and what this one is to it), «⋮» to edit both sides or delete it
 * (confirmed, by the other entry's name), «إضافة علاقة» for a new one.
 *
 * The API's directions (entry-edit.js): a relationship stores its labels from the entry it was made from, and the
 * entry's answer doesn't say which that is. An edit is written as if from this entry, then read back: landed the wrong
 * way round, it is written again swapped (and the side remembered for this visit). A new relationship is refused when
 * the two entries are already linked either way (asked of the other entry too): the API can't save the details of two
 * entries linked twice, and when that is already the case, the section says so.
 */
const RelationshipsSection = ({ novelId, entityId, entity, run, busy, onDirty, refetch }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const addRelationship = useAddRelationship();
  const updateRelationship = useUpdateRelationship();
  const deleteRelationship = useDeleteRelationship();
  const items = relationshipItems(entity.relationships, entityId);
  const doubles = duplicateRelations(items);
  const thisName = entity.name.trim();
  // The side each relationship turned out to be on, learned from an edit's read-back (this visit only).
  const sides = useRef(new Map());

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [addDirty, setAddDirty] = useState(false);
  const [editDirty, setEditDirty] = useState(false);
  useEffect(() => onDirty("relationshipAdd", addDirty), [onDirty, addDirty]);
  useEffect(() => onDirty("relationshipEdit", editDirty), [onDirty, editDirty]);

  const otherNameOf = (item) => item.otherName ?? t("wikiEditor.relationships.deletedEntry");
  const fresh = () => relationshipItems(queryClient.getQueryData(["entity", novelId, entityId])?.relationships, entityId);

  const add = ({ target, thisIs, otherIs }) =>
    run("relationship-add", async () => {
      try {
        // The other entry's own view shows a link back that this one's can't (one without a reverse label).
        const other = await queryClient.fetchQuery({
          queryKey: ["entity", novelId, target.id],
          queryFn: () => fetchEntity(novelId, target.id),
          staleTime: 0,
        });
        if (linkedWith(other, entityId)) {
          throw withMessage(new Error("linked"), t("wikiEditor.relationships.sheet.alreadyLinked", { name: thisName, other: target.name }));
        }
        await addRelationship.mutateAsync({
          novelId,
          relationshipData: {
            sourceEntityId: entityId,
            targetEntityId: target.id,
            relationType: "custom",
            label: thisIs,
            reverseLabel: otherIs,
            description: "",
          },
        });
      } catch (error) {
        if (error?.userMessage) throw error;
        throw withMessage(error, failureText(t, error, t("wikiEditor.relationships.sheet.addFailed")));
      }
      setAddDirty(false);
      setAdding(false);
      toast.success(t("wikiEditor.relationships.sheet.added"));
      return true;
    });

  const write = (item, next, side) =>
    updateRelationship.mutateAsync({ novelId, relationshipId: item.id, relationshipData: relationshipPatch(next, side) });

  const edit = (next) =>
    run("relationship-edit", async () => {
      const item = editing;
      const side = sides.current.get(item.id) ?? item.side;
      try {
        await write(item, next, side);
      } catch (error) {
        throw withMessage(error, failureText(t, error, t("wikiEditor.relationships.sheet.saveFailed")));
      }
      // The save read the entry again: check which way round the labels landed.
      let outcome = relationshipOutcome(fresh(), item.id, next);
      if (outcome === "swapped") {
        const other = side === "target" ? "source" : "target";
        try {
          await write(item, next, other);
        } catch (error) {
          throw withMessage(error, t("wikiEditor.relationships.sheet.swapFailed", { reason: failureText(t, error, t("wikiEditor.saveFailed")) }));
        }
        sides.current.set(item.id, other);
        outcome = relationshipOutcome(fresh(), item.id, next);
      } else if (outcome === "ok") {
        sides.current.set(item.id, side === "unknown" ? "source" : side);
      }
      if (outcome === "missing") {
        setEditDirty(false);
        setEditOpen(false);
        toast.info(t("wikiEditor.relationships.gone"));
        return true;
      }
      if (outcome !== "ok") throw withMessage(new Error(outcome), t("wikiEditor.relationships.sheet.notConfirmed"));
      setEditDirty(false);
      setEditOpen(false);
      toast.success(t("wikiEditor.relationships.sheet.saved"));
      return true;
    });

  const confirmDelete = () =>
    run("relationship-delete", async () => {
      const item = pendingDelete;
      if (!item) return;
      try {
        await deleteRelationship.mutateAsync({ novelId, relationshipId: item.id });
      } catch (error) {
        if (error?.code === "RelationshipNotFound") {
          await refetch();
          setPendingDelete(null);
          toast.info(t("wikiEditor.relationships.gone"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.relationships.deleteFailed")));
        return;
      }
      setPendingDelete(null);
      toast.success(t("wikiEditor.relationships.deleted"));
    });

  return (
    <EditorSection
      id="relationships"
      title={t("wikiEditor.relationships.title")}
      description={t("wikiEditor.relationships.description")}
      action={
        <Button variant="tonal" size="compact" icon={Plus} onClick={() => setAdding(true)} className="w-full sm:w-auto">
          {t("wikiEditor.relationships.add")}
        </Button>
      }
    >
      {doubles.map((double) => (
        <p
          key={double.otherId}
          className="flex items-start gap-3 rounded-card bg-surface-container p-4 text-body-md text-on-surface lg:p-5"
        >
          <Icon icon={CircleAlert} size={20} className="mt-0.5 text-on-surface-variant" />
          <span>{t("wikiEditor.relationships.doubles", { name: double.otherName ?? t("wikiEditor.relationships.deletedEntry") })}</span>
        </p>
      ))}
      {items.length === 0 ? (
        <p className="flex items-center gap-3 rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant lg:p-5">
          <Icon icon={Link2} size={20} />
          {t("wikiEditor.relationships.empty")}
        </p>
      ) : (
        <ul aria-label={t("wikiEditor.relationships.list")} className="rounded-card bg-surface-container">
          {items.map((item) => {
            const otherName = otherNameOf(item);
            return (
              <li key={item.id} className={DIVIDER}>
                <div className="relative flex min-h-16 items-center gap-3 py-3 ps-4 pe-1 state-layer">
                  <Avatar src={item.otherImage} name={otherName} size={48} decorative />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    {item.otherName ? (
                      <Anchor
                        href={entryPath(novelId, item.otherId)}
                        className="truncate text-title-sm text-on-surface before:absolute before:inset-0"
                      >
                        <bdi>{item.otherName}</bdi>
                      </Anchor>
                    ) : (
                      <span className="truncate text-title-sm text-on-surface-variant">{otherName}</span>
                    )}
                    {item.otherIs && (
                      <span className="break-words text-body-sm text-on-surface-variant">
                        {t("wikiEditor.relationships.is", { name: otherName, label: item.otherIs })}
                      </span>
                    )}
                    {item.thisIs && (
                      <span className="break-words text-body-sm text-on-surface-variant">
                        {t("wikiEditor.relationships.is", { name: thisName, label: item.thisIs })}
                      </span>
                    )}
                  </span>
                  <span className="relative z-10 shrink-0">
                    <Menu
                      label={t("wikiEditor.relationships.actions", { name: otherName })}
                      trigger={(props) => (
                        <IconButton icon={EllipsisVertical} label={t("wikiEditor.relationships.actions", { name: otherName })} {...props} />
                      )}
                    >
                      <MenuItem
                        icon={SquarePen}
                        onSelect={() => {
                          setEditing(item);
                          setEditOpen(true);
                        }}
                      >
                        {t("wikiEditor.relationships.edit")}
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} destructive onSelect={() => setPendingDelete(item)}>
                        {t("wikiEditor.relationships.delete")}
                      </MenuItem>
                    </Menu>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AddRelationshipModal
        isOpen={adding}
        onClose={() => {
          setAdding(false);
          setAddDirty(false);
        }}
        novelId={novelId}
        currentEntity={{ id: entityId, name: thisName, imageUrl: entity.imageUrl || null }}
        linkedIds={items.map((item) => item.otherId)}
        onSave={add}
        saving={busy === "relationship-add"}
        blocked={Boolean(busy)}
        onDirtyChange={setAddDirty}
      />
      <EditRelationshipModal
        isOpen={editOpen}
        onClose={() => {
          setEditOpen(false);
          setEditDirty(false);
        }}
        relationship={editing}
        currentEntity={{ id: entityId, name: thisName }}
        onSave={edit}
        saving={busy === "relationship-edit"}
        blocked={Boolean(busy)}
        onDirtyChange={setEditDirty}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "relationship-delete"}
        title={t("wikiEditor.relationships.deleteTitle", { name: pendingDelete ? otherNameOf(pendingDelete) : "" })}
        message={t("wikiEditor.relationships.deleteMessage")}
        confirmLabel={t("wikiEditor.relationships.deleteConfirm")}
      />
    </EditorSection>
  );
};

export default RelationshipsSection;
