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
 * `sectionNames` (the wiki's sections, so a name isn't taken twice), `changes` (what may change, src/pages/novel/wiki
 * wiki.js sectionChanges) and `onSaved(name)` / `onDeleted()` for the page). The novel's author only, as the API allows.
 *
 * - New: POST /api/novels/{novelId}/entities with Name "_section_{name}", Section and Icon (useCreateEntity).
 * - Edit: PATCH /api/novels/{novelId}/entities/{id} with Section, Icon and Name "_section_{name}"; the name only while
 *   the section is empty, else the icon alone (renaming moves the placeholder row, not the entries).
 * - Delete (edit, an empty section): DELETE /api/novels/{novelId}/entities/{id}, after a ConfirmDialog.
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
    // Only on opening: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!opened) return null;

  const original = { name: editMode ? sectionData?.name ?? "" : "", icon: editMode ? knownIcon(sectionData?.icon) : DEFAULT_ICON };
  const trimmed = name.trim();
  // What she may change: everything in a new section; in an existing one what `changes` allows (nothing when unknown).
  const allowed = editMode
    ? { rename: Boolean(changes?.editable && changes?.rename), icon: Boolean(changes?.editable), remove: Boolean(changes?.editable && changes?.remove) }
    : { rename: true, icon: true, remove: false };
  const changed = editMode ? trimmed !== original.name.trim() || icon !== original.icon : trimmed !== "" || icon !== DEFAULT_ICON;
  const busy = saving || deleting;

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["sections", novelId] }, { cancelRefetch: false }),
      queryClient.invalidateQueries({ queryKey: ["entities", novelId] }, { cancelRefetch: false }),
    ]);

  const authHeaders = () => {
    const token = Cookies.get(TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!trimmed) {
      setNameError(t("wiki.sectionSheet.nameRequired"));
      nameInput.current?.focus();
      return;
    }
    if (trimmed !== original.name.trim() && sectionNames.some((other) => String(other).trim() === trimmed)) {
      setNameError(t("wiki.sectionSheet.nameTaken"));
      nameInput.current?.focus();
      return;
    }
    if (editMode && (!changed || !sectionData?.id)) return;
    setSubmitError(null);
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("Section", trimmed);
      formData.append("Icon", icon);
      // Keep the name pattern for section entities
      formData.append("Name", `${PLACEHOLDER}${trimmed}`);
      if (editMode && sectionData?.id) {
        const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/${sectionData.id}`, {
          method: "PATCH",
          headers: authHeaders(),
          body: formData,
        });
        if (!response.ok) throw await apiError(response, t("wiki.sectionSheet.failed"));
      } else {
        await createEntity.mutateAsync({ novelId, data: formData });
      }
      await refresh();
      toast.success(t(editMode ? "wiki.sectionSheet.saved" : "wiki.sectionSheet.created"));
      onSaved?.(trimmed);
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
          <TextField
            ref={nameInput}
            label={t("wiki.sectionSheet.name")}
            value={name}
            maxLength={NAME_MAX}
            showCount={allowed.rename}
            required
            disabled={!allowed.rename}
            error={nameError}
            helper={allowed.rename ? t("wiki.sectionSheet.nameHelper") : t("wiki.sectionSheet.nameLocked")}
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) setNameError(null);
            }}
          />
          <div className="flex flex-col gap-3">
            <span id={iconLabelId} className="text-title-sm text-on-surface">
              {t("wiki.sectionSheet.icon")}
            </span>
            {allowed.icon ? (
              <ChoiceChips labelledBy={iconLabelId} value={icon} onChange={setIcon} options={iconOptions} />
            ) : (
              <p className="text-body-sm text-on-surface-variant">{t("wiki.sectionSheet.locked")}</p>
            )}
          </div>
          {editMode && !changed && <p className="text-body-sm text-on-surface-variant">{t("wiki.sectionSheet.noChanges")}</p>}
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
                aria-describedby={allowed.remove ? undefined : `${formId}-delete-note`}
                onClick={() => setConfirmOpen(true)}
                className="-ms-3"
              >
                {t("wiki.sectionSheet.delete")}
              </Button>
              {!allowed.remove && (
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
