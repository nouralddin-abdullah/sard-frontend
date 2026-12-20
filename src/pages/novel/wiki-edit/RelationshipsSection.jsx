import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, EllipsisVertical, Link2, Plus, RefreshCw, SquarePen, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AddRelationshipModal from "../../../components/novel/AddRelationshipModal";
import EditRelationshipModal from "../../../components/novel/EditRelationshipModal";
import { useAddRelationship } from "../../../hooks/entity/useAddRelationship";
import { useDeleteRelationship } from "../../../hooks/entity/useDeleteRelationship";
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
import {
  duplicateRelations,
  knowsSides,
  linkedWith,
  relationshipItems,
  relationshipOutcome,
  relationshipPatch,
} from "./entry-edit.js";
import { failureText, withMessage } from "./failure";
import { focusAfterDelete, neighboursOf, readEntry } from "./read-entry";
import useSheetDraft from "./useSheetDraft";

// A row's hairline, inset to the text column (start padding 16 + avatar 48 + gap 12).
const DIVIDER =
  "relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-19 not-first:before:h-px not-first:before:bg-outline-variant";

/**
 * «العلاقات» of the entry editor (docs/design/page-inventory.md Phase 5C): each relationship from this entry's side
 * (the other entry, linked; what it is to this one, and what this one is to it), «⋮» to edit both sides or delete it
 * (confirmed, by the other entry's name), «إضافة علاقة» for a new one. The sheets keep what she typed until it is saved
 * or she chooses to leave it; after a delete the focus goes to the next relationship.
 *
 * The API's directions (entry-edit.js): a relationship stores its labels from the entry it was made from. When the
 * API says which that is (`sourceEntityId`, backend #98), an edit is one write from the right side. Before that, an
 * edit is written as if from this entry and the entry is read again (never the cache, which a failed read leaves as
 * it was): landed the wrong way round, it is written again swapped (once more if that fails) and the side remembered
 * for this visit. A read that fails sends nothing more: the labels stay as she saved them and the sheet says they
 * couldn't be checked. A swap that still fails keeps the sheet open with the error, asks before she leaves it, and
 * marks the row (with «تصحيح») until it is put right. Until the API says which side, a new relationship is also
 * refused when the two entries are already linked either way (asked of the other entry too): such an API can't save
 * the details of two entries linked twice, and when that is already the case, the section says so.
 */
const RelationshipsSection = ({ novelId, entityId, entity, run, busy, onDirty, refetch }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const addRelationship = useAddRelationship();
  const updateRelationship = useUpdateRelationship();
  const deleteRelationship = useDeleteRelationship();
  const items = relationshipItems(entity.relationships, entityId);
  const sidesKnown = knowsSides(entity.relationships);
  const doubles = sidesKnown ? [] : duplicateRelations(items);
  const thisName = entity.name.trim();
  // The side each relationship turned out to be on, learned from an edit's read-back (this visit only).
  const sides = useRef(new Map());
  // Relationships stored backwards whose corrective write failed: id → the labels she asked for.
  const [reversed, setReversed] = useState(() => new Map());
  const markReversed = (id, next) => setReversed((current) => new Map(current).set(id, next));
  const clearReversed = (id) =>
    setReversed((current) => {
      if (!current.has(id)) return current;
      const copy = new Map(current);
      copy.delete(id);
      return copy;
    });

  const addDraft = useSheetDraft("relationshipAdd", onDirty);
  const editDraft = useSheetDraft("relationshipEdit", onDirty);
  const [pendingDelete, setPendingDelete] = useState(null);
  const addButton = useRef(null);
  const deleteTarget = useRef(null);

  const otherNameOf = (item) => item.otherName ?? t("wikiEditor.relationships.deletedEntry");

  const add = ({ target, thisIs, otherIs }) =>
    run("relationship-add", async () => {
      try {
        if (!sidesKnown) {
          // The other entry's own view shows a link back that this one's can't (one without a reverse label).
          const other = await readEntry(queryClient, novelId, target.id);
          if (!knowsSides(other?.relationships) && linkedWith(other, entityId)) {
            throw withMessage(new Error("linked"), t("wikiEditor.relationships.sheet.alreadyLinked", { name: thisName, other: target.name }));
          }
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
        const failed = error?.userMessage ? error : withMessage(error, failureText(t, error, t("wikiEditor.relationships.sheet.addFailed")));
        if (!addDraft.isOpen()) toast.error(failed.userMessage);
        throw failed;
      }
      toast.success(t("wikiEditor.relationships.sheet.added"));
      return true;
    });

  const write = (item, next, side) =>
    updateRelationship.mutateAsync({ novelId, relationshipId: item.id, relationshipData: relationshipPatch(next, side) });

  /** Writes `next` from the other entry's side (the labels landed backwards), and once more if that fails. */
  const writeSwapped = async (item, next) => {
    try {
      await write(item, next, "target");
    } catch {
      await write(item, next, "target");
    }
  };

  const saved = (item) => {
    clearReversed(item.id);
    toast.success(t("wikiEditor.relationships.sheet.saved"));
    return true;
  };

  const edit = (next) =>
    run("relationship-edit", async () => {
      const item = editDraft.item;
      const side = sides.current.get(item.id) ?? item.side;
      const startedAt = Date.now();
      try {
        await write(item, next, side);
      } catch (error) {
        const failed = withMessage(error, failureText(t, error, t("wikiEditor.relationships.sheet.saveFailed")));
        if (!editDraft.isOpen()) toast.error(failed.userMessage);
        throw failed;
      }
      // The side is known (the API said, or an earlier read-back did): written the right way round.
      if (side !== "unknown") return saved(item);

      // Read the entry again to see which way round the labels landed; on no account guess from the cache.
      let fresh;
      try {
        fresh = await readEntry(queryClient, novelId, entityId, { since: startedAt });
      } catch {
        return { notice: t("wikiEditor.relationships.sheet.unverified") };
      }
      const outcome = relationshipOutcome(relationshipItems(fresh?.relationships, entityId), item.id, next);
      if (outcome === "missing") {
        toast.info(t("wikiEditor.relationships.gone"));
        return true;
      }
      if (outcome === "ok") {
        sides.current.set(item.id, "source");
        return saved(item);
      }
      if (outcome !== "swapped") throw withMessage(new Error(outcome), t("wikiEditor.relationships.sheet.notConfirmed"));
      // Stored from the other entry's side: it now reads backwards until it is written again swapped.
      sides.current.set(item.id, "target");
      markReversed(item.id, next);
      try {
        await writeSwapped(item, next);
      } catch (error) {
        const failed = withMessage(
          error,
          t("wikiEditor.relationships.sheet.swapFailed", { reason: failureText(t, error, t("wikiEditor.saveFailed")) })
        );
        if (!editDraft.isOpen()) toast.error(failed.userMessage);
        throw failed;
      }
      return saved(item);
    });

  /** «تصحيح» on a row stored backwards: the corrective write again. */
  const fix = (item) =>
    run("relationship-fix", async () => {
      const next = reversed.get(item.id);
      if (!next) return;
      try {
        await write(item, next, "target");
      } catch (error) {
        toast.error(t("wikiEditor.relationships.fixFailed", { reason: failureText(t, error, t("wikiEditor.saveFailed")) }));
        return;
      }
      saved(item);
    });

  // Leaving a relationship that reads backwards: said in so many words.
  const closeEdit = () =>
    editDraft.onClose(
      reversed.has(editDraft.item?.id)
        ? {
            title: t("wikiEditor.relationships.reversed.title"),
            message: t("wikiEditor.relationships.reversed.message", { name: otherNameOf(editDraft.item) }),
            confirmLabel: t("wikiEditor.relationships.reversed.leave"),
            cancelLabel: t("wikiEditor.relationships.reversed.keep"),
          }
        : undefined
    );

  const askDelete = (item) => {
    deleteTarget.current = neighboursOf(
      items.map((row) => row.id),
      item.id
    );
    setPendingDelete(item);
  };

  const confirmDelete = () =>
    run("relationship-delete", async () => {
      const item = pendingDelete;
      if (!item) return;
      try {
        await deleteRelationship.mutateAsync({ novelId, relationshipId: item.id });
      } catch (error) {
        if (error?.code === "RelationshipNotFound") {
          await refetch();
          if (deleteTarget.current) deleteTarget.current.gone = true;
          clearReversed(item.id);
          setPendingDelete(null);
          toast.info(t("wikiEditor.relationships.gone"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.relationships.deleteFailed")));
        return;
      }
      if (deleteTarget.current) deleteTarget.current.gone = true;
      clearReversed(item.id);
      setPendingDelete(null);
      toast.success(t("wikiEditor.relationships.deleted"));
    });

  return (
    <EditorSection
      id="relationships"
      title={t("wikiEditor.relationships.title")}
      description={t("wikiEditor.relationships.description")}
      action={
        <Button ref={addButton} variant="tonal" size="compact" icon={Plus} onClick={() => addDraft.openFor(null)} className="w-full sm:w-auto">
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
                        data-row-focus={item.id}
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
                        <IconButton
                          icon={EllipsisVertical}
                          label={t("wikiEditor.relationships.actions", { name: otherName })}
                          data-row-focus={item.otherName ? undefined : item.id}
                          {...props}
                        />
                      )}
                    >
                      <MenuItem icon={SquarePen} onSelect={() => editDraft.openFor(item)}>
                        {t("wikiEditor.relationships.edit")}
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} destructive onSelect={() => askDelete(item)}>
                        {t("wikiEditor.relationships.delete")}
                      </MenuItem>
                    </Menu>
                  </span>
                </div>
                {reversed.has(item.id) && (
                  <div className="flex flex-col gap-2 pe-4 pb-3 ps-19 sm:flex-row sm:items-center sm:gap-3">
                    <p className="flex flex-1 items-start gap-2 text-body-sm text-on-surface">
                      <Icon icon={CircleAlert} size={18} className="mt-0.5 shrink-0 text-error" />
                      <span>{t("wikiEditor.relationships.reversed.row", { name: otherName })}</span>
                    </p>
                    <Button
                      variant="tonal"
                      size="compact"
                      icon={RefreshCw}
                      loading={busy === "relationship-fix"}
                      disabled={Boolean(busy) && busy !== "relationship-fix"}
                      onClick={() => fix(item)}
                      aria-label={t("wikiEditor.relationships.reversed.fixLabel", { name: otherName })}
                      className="self-start sm:self-auto"
                    >
                      {t("wikiEditor.relationships.reversed.fix")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AddRelationshipModal
        isOpen={addDraft.open}
        session={addDraft.session}
        onClose={() => addDraft.onClose()}
        onDone={addDraft.done}
        novelId={novelId}
        currentEntity={{ id: entityId, name: thisName, imageUrl: entity.imageUrl || null }}
        linkedIds={items.map((item) => item.otherId)}
        refuseLinked={!sidesKnown}
        onSave={add}
        saving={busy === "relationship-add"}
        blocked={Boolean(busy)}
        onDirtyChange={addDraft.setDirty}
      />
      {addDraft.dialog}
      <EditRelationshipModal
        isOpen={editDraft.open}
        session={editDraft.session}
        onClose={closeEdit}
        onDone={editDraft.done}
        relationship={editDraft.item}
        currentEntity={{ id: entityId, name: thisName }}
        onSave={edit}
        saving={busy === "relationship-edit"}
        blocked={Boolean(busy)}
        onDirtyChange={editDraft.setDirty}
      />
      {editDraft.dialog}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "relationship-delete"}
        returnFocusTo={focusAfterDelete(deleteTarget, () => addButton.current)}
        title={t("wikiEditor.relationships.deleteTitle", { name: pendingDelete ? otherNameOf(pendingDelete) : "" })}
        message={t("wikiEditor.relationships.deleteMessage")}
        confirmLabel={t("wikiEditor.relationships.deleteConfirm")}
      />
    </EditorSection>
  );
};

export default RelationshipsSection;
