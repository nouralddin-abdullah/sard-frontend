import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import RelationshipLabels from "../../pages/novel/wiki-edit/RelationshipLabels";
import { cleanValue } from "../../pages/novel/wiki-edit/entry-edit.js";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";

/**
 * A relationship's two sides, edited (docs/design/page-inventory.md Phase 5C: the old modal as a Sheet): what this
 * entry is to the other one and what the other one is to it (RelationshipLabels), both required. `relationship` is a
 * row of entry-edit.js relationshipItems; `onSave({ thisIs, otherIs })` is the page's write, which writes them the
 * right way round whichever entry the relationship was made from, and rejects with the words to show (the sheet keeps
 * what she typed). Saving unchanged labels just closes it.
 */
const EditRelationshipModal = ({ isOpen, onClose, relationship, currentEntity, onSave, saving = false, blocked = false, onDirtyChange }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [labels, setLabels] = useState({ thisIs: "", otherIs: "" });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const firstLabel = useRef(null);
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // Filled in with the relationship as it is, every time it opens.
  useEffect(() => {
    if (!isOpen || !relationship) return;
    setLabels({ thisIs: relationship.thisIs, otherIs: relationship.otherIs });
    setErrors({});
    setSubmitError(null);
    // Only on opening: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const changed =
    Boolean(relationship) &&
    (cleanValue(labels.thisIs) !== relationship.thisIs || cleanValue(labels.otherIs) !== relationship.otherIs);
  useEffect(() => {
    onDirtyChange?.(isOpen && changed);
  }, [isOpen, changed, onDirtyChange]);

  if (!opened || !relationship) return null;

  const otherName = relationship.otherName ?? t("wikiEditor.relationships.deletedEntry");

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!cleanValue(labels.thisIs)) next.thisIs = t("wikiEditor.relationships.sheet.labelRequired");
    if (!cleanValue(labels.otherIs)) next.otherIs = t("wikiEditor.relationships.sheet.labelRequired");
    setErrors(next);
    if (next.thisIs || next.otherIs) {
      if (next.thisIs) firstLabel.current?.focus();
      return;
    }
    if (!changed) {
      onClose();
      return;
    }
    setSubmitError(null);
    try {
      await onSave({ thisIs: cleanValue(labels.thisIs), otherIs: cleanValue(labels.otherIs) });
    } catch (error) {
      setSubmitError(error?.userMessage ?? t("wikiEditor.saveFailed"));
    }
  };

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("wikiEditor.relationships.sheet.editTitle", { name: otherName })}
      closeOnBackdrop={!changed && !saving}
      dismissible={!saving}
      footer={
        <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
          {t("wikiEditor.relationships.sheet.save")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        <div className="flex items-center gap-3 rounded-input bg-surface-container-high p-3">
          <Avatar src={relationship.otherImage} name={otherName} size={40} decorative />
          <bdi className="min-w-0 flex-1 truncate text-title-sm text-on-surface">{otherName}</bdi>
        </div>
        <RelationshipLabels
          thisName={currentEntity?.name}
          otherName={otherName}
          value={labels}
          onChange={(next) => {
            setLabels(next);
            setErrors((current) => ({
              thisIs: next.thisIs.trim() ? null : current.thisIs,
              otherIs: next.otherIs.trim() ? null : current.otherIs,
            }));
          }}
          errors={errors}
          firstRef={firstLabel}
        />
        {submitError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {submitError}
          </p>
        )}
      </form>
    </Sheet>
  );
};

export default EditRelationshipModal;
