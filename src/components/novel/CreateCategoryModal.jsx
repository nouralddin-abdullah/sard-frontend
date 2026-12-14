import { useEffect, useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { AVAILABLE_ICONS, DEFAULT_ICON, VALID_ICON_IDS } from "../../constants/category-icons";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { useCreateEntity } from "../../hooks/entity/useCreateEntity";
import { fetchEntities } from "../../hooks/entity/useGetEntities";
import { sameSectionName, sectionChanges } from "../../pages/novel/wiki/wiki";
import { apiError, arabicMessage } from "../../utils/api-error";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Sheet from "../../ui/Sheet";
import TextField from "../../ui/TextField";

// The API's limit on a section's name (CreateEntityCommandValidator).
const NAME_MAX = 50;
// A section is kept as a row named "_section_{name}" (Domain/Seo/WikiPages.cs SectionPlaceholderPrefix).
const PLACEHOLDER = "_section_";

const knownIcon = (icon) => (VALID_ICON_IDS.includes(String(icon ?? "").toLowerCase()) ? String(icon).toLowerCase() : DEFAULT_ICON);

/**
 * A wiki section, new or edited (docs/design/page-inventory.md Phase 2B: the old modal as a Sheet, same props, plus
 * `sectionNames` (the wiki's sections, so a name isn't taken twice), `changes` (what may change, as the page knew it
 * when the sheet opened: src/pages/novel/wiki/wiki.js sectionChanges) and `onSaved(name)` / `onDeleted()` for the
 * page). The novel's author only, as the API allows.
 *
 * - New: POST /api/novels/{novelId}/entities with Name "_section_{name}", Section and Icon (useCreateEntity).
 * - Edit: PATCH /api/novels/{novelId}/entities/{id} with what changed only (the API applies only the fields sent): Icon
 *   alone for a new icon; Section and Name "_section_{name}" for a new name, which only an empty section with its own
 *   placeholder row may take (renaming moves that row, not the entries).
 * - Delete (an empty section with its placeholder): DELETE /api/novels/{novelId}/entities/{id}, after a ConfirmDialog.
 * Before a rename or a delete the section is asked again (its first entry, GET …/entities?section&pageSize=1): one added
 * meanwhile (another tab, a refresh still on its way) refuses it, says so, and locks those fields.
 * Then the sections and entries are refetched (by their query keys: before the redesign a bare array refreshed every
 * query on the site). A refusal is said in the sheet (role="alert") and the form keeps what she typed; a backdrop click
 * doesn't close it once something changed.
 */
const CreateCategoryModal = ({
  isOpen,
  onClose,
  novelId,
  // Edit mode props
  editMode = false,
  sectionData = null, // { id, name, icon } - the section to edit
  sectionNames = [],
  changes = null,
  onSaved,
  onDeleted,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const createEntity = useCreateEntity();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [nameError, setNameError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // What the API said when asked again before a write (it overrides `changes` from then on).
  const [latest, setLatest] = useState(null);
  const nameInput = useRef(null);
  const formId = useId();
  const iconLabelId = useId();
  // Rendered from its first opening on (closed until then), so it can close with its animation and return focus.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // Filled in with the section as it is (or empty), every time it opens.
  useEffect(() => {
    if (!isOpen) return;
    setName(editMode ? sectionData?.name ?? "" : "");
    setIcon(editMode ? knownIcon(sectionData?.icon) : DEFAULT_ICON);
    setNameError(null);
    setSubmitError(null);
    setConfirmOpen(false);
    setLatest(null);
    // Only on opening: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!opened) return null;

  const original = { name: editMode ? sectionData?.name ?? "" : "", icon: editMode ? knownIcon(sectionData?.icon) : DEFAULT_ICON };
  const trimmed = name.trim();
  const known = latest ?? changes;
  // What she may change: everything in a new section; in an existing one the icon (sent alone, always safe), and the
  // name and delete when the section allows them (never while that is unknown).
  const allowed = editMode
    ? { rename: Boolean(known?.rename), remove: Boolean(known?.remove) }
    : { rename: true, remove: false };
  const renamed = editMode && allowed.rename && trimmed !== original.name.trim();
  const iconChanged = icon !== original.icon;
  const changed = editMode ? renamed || iconChanged : trimmed !== "" || iconChanged;
  const busy = saving || deleting;
  // Why the name and delete are locked: the section came from an entry (no row of its own), or it has entries.
  const lockedReason = known && !known.placeholder ? t("wiki.sectionSheet.noPlaceholder") : null;

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["sections", novelId] }, { cancelRefetch: false }),
      queryClient.invalidateQueries({ queryKey: ["entities", novelId] }, { cancelRefetch: false }),
    ]);

  const authHeaders = () => {
    const token = Cookies.get(TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  /** Asks the API for the section's first entry: what may change now (null when that can't be told). */
  const askAgain = async () => {
    const page = await fetchEntities(novelId, { section: original.name, pageNumber: 1, pageSize: 1 });
    return sectionChanges(sectionData, page?.items ?? [], Number(page?.totalItemsCount));
  };

  /** True when the section still allows `what` ("rename", "remove"); otherwise says why and locks it. */
  const stillAllows = async (what) => {
    const now = await askAgain();
    if (now?.[what]) return true;
    setLatest(now ?? { placeholder: true, empty: false, icon: true, rename: false, remove: false });
    setSubmitError(t("wiki.sectionSheet.changedMeanwhile"));
    queryClient.invalidateQueries({ queryKey: ["entities", novelId] });
    return false;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!trimmed) {
      setNameError(t("wiki.sectionSheet.nameRequired"));
      nameInput.current?.focus();
      return;
    }
    if ((!editMode || renamed) && sectionNames.some((other) => sameSectionName(other, trimmed) && other !== original.name)) {
      setNameError(t("wiki.sectionSheet.nameTaken"));
      nameInput.current?.focus();
      return;
    }
    if (editMode && (!changed || !sectionData?.id)) return;
    setSubmitError(null);
    setSaving(true);
    try {
      const formData = new FormData();
      if (editMode) {
        // Only what changed: the API applies only the fields sent.
        if (renamed) {
          if (!(await stillAllows("rename"))) return;
          formData.append("Section", trimmed);
          // Keep the name pattern for section entities
          formData.append("Name", `${PLACEHOLDER}${trimmed}`);
        }
        if (iconChanged) formData.append("Icon", icon);
        const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/${sectionData.id}`, {
          method: "PATCH",
          headers: authHeaders(),
          body: formData,
        });
        if (!response.ok) throw await apiError(response, t("wiki.sectionSheet.failed"));
      } else {
        formData.append("Name", `${PLACEHOLDER}${trimmed}`);
        formData.append("Section", trimmed);
        formData.append("Icon", icon);
        await createEntity.mutateAsync({ novelId, data: formData });
      }
      await refresh();
      toast.success(t(editMode ? "wiki.sectionSheet.saved" : "wiki.sectionSheet.created"));
      onSaved?.(renamed || !editMode ? trimmed : original.name);
      onClose();
    } catch (error) {
      // The API's Arabic message; a lost connection ("Failed to fetch") gets ours.
      setSubmitError(arabicMessage(error?.message) || t("wiki.sectionSheet.failed"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!sectionData?.id || !allowed.remove) return;
    setDeleting(true);
    try {
      if (!(await stillAllows("remove"))) {
        setConfirmOpen(false);
        return;
      }
      const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/${sectionData.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!response.ok) throw await apiError(response, t("wiki.sectionSheet.deleteFailed"));
      await refresh();
      toast.success(t("wiki.sectionSheet.deleted"));
      setConfirmOpen(false);
      onDeleted?.();
      onClose();
    } catch (error) {
      setConfirmOpen(false);
      setSubmitError(arabicMessage(error?.message) || t("wiki.sectionSheet.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  const iconOptions = AVAILABLE_ICONS.map(({ id, label, component }) => ({ value: id, label, icon: component }));

  return (
    <>
      <Sheet
        open={isOpen}
        onClose={onClose}
        title={t(editMode ? "wiki.sectionSheet.editTitle" : "wiki.sectionSheet.createTitle")}
        closeOnBackdrop={!changed && !busy}
        dismissible={!busy}
        footer={
          <Button type="submit" form={formId} loading={saving} disabled={(editMode && !changed) || deleting}>
            {t(editMode ? "wiki.sectionSheet.save" : "wiki.sectionSheet.create")}
          </Button>
        }
      >
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
          {lockedReason && (
            <p id={`${formId}-locked`} className="rounded-input bg-surface-container-high p-3 text-body-md text-on-surface-variant">
              {lockedReason}
            </p>
          )}
          <TextField
            ref={nameInput}
            label={t("wiki.sectionSheet.name")}
            value={allowed.rename ? name : original.name}
            maxLength={NAME_MAX}
            showCount={allowed.rename}
            required
            disabled={!allowed.rename}
            error={nameError}
            helper={
              allowed.rename
                ? t("wiki.sectionSheet.nameHelper")
                : lockedReason
                  ? undefined
                  : t("wiki.sectionSheet.nameLocked")
            }
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) setNameError(null);
            }}
          />
          <div className="flex flex-col gap-3">
            <span id={iconLabelId} className="text-title-sm text-on-surface">
              {t("wiki.sectionSheet.icon")}
            </span>
            <ChoiceChips labelledBy={iconLabelId} value={icon} onChange={setIcon} options={iconOptions} />
          </div>
          {editMode && !changed && !submitError && (
            <p className="text-body-sm text-on-surface-variant">{t("wiki.sectionSheet.noChanges")}</p>
          )}
          {submitError && (
            <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
              {submitError}
            </p>
          )}
          {editMode && (
            <div className="flex flex-col items-start gap-1">
              <Button
                variant="destructive"
                size="compact"
                icon={Trash2}
                disabled={!allowed.remove || busy}
                aria-describedby={allowed.remove ? undefined : lockedReason ? `${formId}-locked` : `${formId}-delete-note`}
                onClick={() => setConfirmOpen(true)}
                className="-ms-3"
              >
                {t("wiki.sectionSheet.delete")}
              </Button>
              {!allowed.remove && !lockedReason && (
                <p id={`${formId}-delete-note`} className="text-body-sm text-on-surface-variant">
                  {t("wiki.sectionSheet.deleteLocked")}
                </p>
              )}
            </div>
          )}
        </form>
      </Sheet>
      {editMode && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={remove}
          destructive
          loading={deleting}
          title={t("wiki.sectionSheet.deleteTitle")}
          message={t("wiki.sectionSheet.deleteMessage", { name: original.name })}
          confirmLabel={t("wiki.sectionSheet.delete")}
        />
      )}
    </>
  );
};

export default CreateCategoryModal;
