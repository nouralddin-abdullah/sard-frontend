import { useEffect, useRef, useState } from "react";
import { ListTree, Plus, Save, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import AddAttributeModal from "../../../components/novel/AddAttributeModal";
import { useUpdateEntity } from "../../../hooks/entity/useUpdateEntity";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import TextArea from "../../../ui/TextArea";
import SaveBar from "../../work/studio/SaveBar";
import EditorSection from "./EditorSection";
import {
  attributeProblems,
  attributeRowsOf,
  attributesDirty,
  listItems,
  mergeAttributes,
  newAttributeRow,
  rebaseAttributes,
} from "./entry-edit.js";
import { failureText } from "./failure";
import useSheetDraft from "./useSheetDraft";

/**
 * «السمات» of the entry editor (docs/design/page-inventory.md Phase 5C): each attribute's value in a field (a list's
 * items a line each), «حذف» per attribute (confirmed, by its name, and only gone once saved), «إضافة سمة»
 * (AddAttributeModal), then «حفظ السمات» / «تراجع» in a save bar. The API keeps the attributes as one JSON object
 * that a save replaces, so a save reads them again first and sends them with only her changes on top
 * (entry-edit.js mergeAttributes): an attribute changed elsewhere meanwhile, that she didn't touch, stays. One she
 * didn't touch is sent back exactly as it came (a number stays a number). A failed save keeps every row and says why.
 * A single value is a line that wraps and grows (a long one stays readable); the add sheet keeps what she typed until
 * she adds it or chooses to leave it (useSheetDraft).
 */
const AttributesSection = ({ novelId, entityId, attributes, dataUpdatedAt, run, busy, onDirty, refetch, doublesMessage }) => {
  const { t } = useTranslation();
  const updateEntity = useUpdateEntity();
  const [rows, setRows] = useState(() => attributeRowsOf(attributes));
  const [removedKeys, setRemovedKeys] = useState([]);
  const [problems, setProblems] = useState({});
  const [alert, setAlert] = useState(null);
  const addDraft = useSheetDraft("attributeAdd", onDirty);
  const [pendingRemove, setPendingRemove] = useState(null);
  const fields = useRef(new Map());
  const nextId = useRef(0);
  const saving = busy === "attributes";
  const dirty = attributesDirty(rows, removedKeys);

  const [seen, setSeen] = useState(dataUpdatedAt);
  if (seen !== dataUpdatedAt) {
    // The entry was read again: the attributes she hasn't touched follow it, hers stay.
    setSeen(dataUpdatedAt);
    const next = rebaseAttributes(rows, removedKeys, attributes);
    setRows(next.rows);
    setRemovedKeys(next.removedKeys);
  }

  useEffect(() => onDirty("attributes", dirty), [onDirty, dirty]);

  const change = (id, text) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, text } : row)));
    if (problems[id]) setProblems((current) => ({ ...current, [id]: null }));
  };

  const remove = (row) => {
    setRows((current) => current.filter((item) => item.id !== row.id));
    if (row.key !== null) setRemovedKeys((current) => [...current, row.key]);
    setPendingRemove(null);
  };

  const discard = () => {
    setRows(attributeRowsOf(attributes));
    setRemovedKeys([]);
    setProblems({});
    setAlert(null);
  };

  const save = () =>
    run("attributes", async () => {
      setAlert(null);
      const found = attributeProblems(rows);
      setProblems(found);
      const first = rows.find((row) => found[row.id]);
      if (first) {
        fields.current.get(first.id)?.focus();
        return;
      }
      // What the API has now, with her changes on top.
      const { data: fresh, isError } = await refetch();
      const merged = mergeAttributes(isError ? attributes : fresh?.attributes ?? attributes, rows, removedKeys);
      const form = new FormData();
      form.append("AttributesJson", JSON.stringify(merged));
      try {
        await updateEntity.mutateAsync({ novelId, entityId, data: form });
      } catch (error) {
        setAlert(error?.status >= 500 && doublesMessage ? doublesMessage : failureText(t, error, t("wikiEditor.attributes.failed")));
        return;
      }
      // The entry was read again by the save: her rows now match it (rebaseAttributes), and anything she changed while
      // it was on its way stays unsaved.
      toast.success(t("wikiEditor.attributes.saved"));
    });

  const problemText = (row) => {
    const problem = problems[row.id];
    if (!problem) return null;
    return t(`wikiEditor.attributes.problems.${row.kind === "list" && problem === "valueRequired" ? "itemsRequired" : problem}`);
  };

  return (
    <EditorSection
      id="attributes"
      title={t("wikiEditor.attributes.title")}
      description={t("wikiEditor.attributes.description")}
      unsaved={dirty}
      action={
        <Button variant="tonal" size="compact" icon={Plus} onClick={() => addDraft.openFor(null)} className="w-full sm:w-auto">
          {t("wikiEditor.attributes.add")}
        </Button>
      }
    >
      {rows.length === 0 ? (
        <p className="flex items-center gap-3 rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant lg:p-5">
          <Icon icon={ListTree} size={20} />
          {t("wikiEditor.attributes.empty")}
        </p>
      ) : (
        <ul
          aria-label={t("wikiEditor.attributes.list")}
          className="grid gap-x-4 gap-y-4 rounded-card bg-surface-container p-4 md:grid-cols-2 lg:p-5"
        >
          {rows.map((row) => {
            const name = row.name.trim() || t("wikiEditor.attributes.unnamed");
            const remover = (
              <IconButton
                icon={Trash2}
                label={t("wikiEditor.attributes.remove", { name })}
                onClick={() => setPendingRemove(row)}
                className="mt-1"
              />
            );
            const ref = (element) => {
              if (element) fields.current.set(row.id, element);
              else fields.current.delete(row.id);
            };
            return (
              <li key={row.id} className="flex min-w-0 items-start gap-1">
                {row.kind === "other" ? (
                  <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-1 rounded-input bg-surface-container-high px-4 py-2">
                    <span className="text-label-md text-on-surface-variant">
                      <bdi>{name}</bdi>
                    </span>
                    <span className="break-words text-body-lg text-on-surface" dir="auto">
                      {row.text}
                    </span>
                    <span className="text-body-sm text-on-surface-variant">{t("wikiEditor.attributes.otherNote")}</span>
                  </div>
                ) : row.kind === "list" ? (
                  <TextArea
                    ref={ref}
                    label={name}
                    value={row.text}
                    rows={Math.max(3, Math.min(8, row.text.split("\n").length + 1))}
                    error={problemText(row)}
                    helper={t("wikiEditor.attributes.itemsCount", { count: listItems(row.text).length })}
                    onChange={(event) => change(row.id, event.target.value)}
                    className="min-w-0 flex-1"
                  />
                ) : (
                  <TextArea
                    ref={ref}
                    singleLine
                    label={name}
                    value={row.text}
                    error={problemText(row)}
                    onChange={(event) => change(row.id, event.target.value)}
                    className="min-w-0 flex-1"
                  />
                )}
                {remover}
              </li>
            );
          })}
        </ul>
      )}
      {alert && (
        <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
          {alert}
        </p>
      )}
      {dirty && (
        <SaveBar note={t("wikiEditor.attributes.unsaved")}>
          <Button icon={Save} loading={saving} disabled={Boolean(busy) && !saving} onClick={save} className="w-full sm:w-auto">
            {t("wikiEditor.attributes.save")}
          </Button>
          <Button variant="text" icon={Undo2} mirror onClick={discard} disabled={saving} className="w-full sm:w-auto">
            {t("wikiEditor.undo")}
          </Button>
        </SaveBar>
      )}

      <AddAttributeModal
        isOpen={addDraft.open}
        session={addDraft.session}
        onClose={() => addDraft.onClose()}
        onDone={addDraft.done}
        onDirtyChange={addDraft.setDirty}
        rows={rows}
        onAdd={(added) => {
          nextId.current += 1;
          setRows((current) => [...current, newAttributeRow(added, `new-${nextId.current}`)]);
        }}
      />
      {addDraft.dialog}
      <ConfirmDialog
        open={Boolean(pendingRemove)}
        onClose={() => setPendingRemove(null)}
        onConfirm={() => pendingRemove && remove(pendingRemove)}
        destructive
        title={t("wikiEditor.attributes.removeTitle", {
          name: pendingRemove ? pendingRemove.name.trim() || t("wikiEditor.attributes.unnamed") : "",
        })}
        message={t(pendingRemove?.key === null ? "wikiEditor.attributes.removeNewMessage" : "wikiEditor.attributes.removeMessage")}
        confirmLabel={t("wikiEditor.attributes.removeConfirm")}
      />
    </EditorSection>
  );
};

export default AttributesSection;
