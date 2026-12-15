import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { attributeNameTaken, cleanValue, listItems } from "../../pages/novel/wiki-edit/entry-edit.js";
import Button from "../../ui/Button";
import SegmentedControl from "../../ui/SegmentedControl";
import Sheet from "../../ui/Sheet";
import TextArea from "../../ui/TextArea";
import TextField from "../../ui/TextField";

/**
 * A new attribute of a wiki entry (docs/design/page-inventory.md Phase 5C: the old modal as a Sheet): its name, one
 * value or a list (a line each; the old "*" and "-" bullets are dropped), added to the page's attributes as a row that
 * waits for «حفظ السمات» with the others. Nothing is sent from here. A name the entry already has (Arabic forms aside)
 * is refused, and so is an empty value. `rows` are the attributes on the page; `onAdd({ name, kind, text })`. It
 * empties itself when a new `session` starts (useSheetDraft): closed with text in it, the page asks first, and a
 * reopening keeps what she typed; `onDirtyChange` tells the page (the leave guard).
 */
const AddAttributeModal = ({ isOpen, session, onClose, onAdd, onDone, rows = [], onDirtyChange }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("text");
  const [value, setValue] = useState("");
  const [errors, setErrors] = useState({});
  const nameInput = useRef(null);
  const valueInput = useRef(null);
  // Rendered from its first opening on, so it can close with its animation and give the focus back.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // A new session: empty.
  useEffect(() => {
    setName("");
    setKind("text");
    setValue("");
    setErrors({});
  }, [session]);

  const filled = Boolean(name.trim() || value.trim());
  useEffect(() => {
    onDirtyChange?.(filled);
  }, [filled, onDirtyChange]);

  if (!opened) return null;

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!cleanValue(name)) next.name = t("wikiEditor.attributes.problems.nameRequired");
    else if (attributeNameTaken(rows, name)) next.name = t("wikiEditor.attributes.problems.nameTaken");
    if (kind === "list" ? listItems(value).length === 0 : !cleanValue(value)) {
      next.value = t(kind === "list" ? "wikiEditor.attributes.problems.itemsRequired" : "wikiEditor.attributes.problems.valueRequired");
    }
    setErrors(next);
    if (next.name) {
      nameInput.current?.focus();
      return;
    }
    if (next.value) {
      valueInput.current?.focus();
      return;
    }
    onAdd({ name: cleanValue(name), kind, text: value });
    setName("");
    setValue("");
    onDone();
  };

  const items = listItems(value).length;

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("wikiEditor.attributes.sheet.title")}
      closeOnBackdrop={!filled}
      footer={
        <Button type="submit" form={formId}>
          {t("wikiEditor.attributes.sheet.add")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pt-1">
        <TextField
          ref={nameInput}
          label={t("wikiEditor.attributes.sheet.name")}
          value={name}
          required
          error={errors.name}
          helper={t("wikiEditor.attributes.sheet.nameHelper")}
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name) setErrors((current) => ({ ...current, name: null }));
          }}
        />
        <div className="flex flex-col gap-2">
          <span className="text-title-sm text-on-surface">{t("wikiEditor.attributes.sheet.kind")}</span>
          <SegmentedControl
            label={t("wikiEditor.attributes.sheet.kind")}
            value={kind}
            onChange={(next) => {
              setKind(next);
              setErrors((current) => ({ ...current, value: null }));
            }}
            options={[
              { value: "text", label: t("wikiEditor.attributes.sheet.single") },
              { value: "list", label: t("wikiEditor.attributes.sheet.list") },
            ]}
            className="self-start"
          />
        </div>
        {kind === "list" ? (
          <TextArea
            ref={valueInput}
            label={t("wikiEditor.attributes.sheet.items")}
            value={value}
            rows={5}
            error={errors.value}
            helper={t("wikiEditor.attributes.itemsCount", { count: items })}
            onChange={(event) => {
              setValue(event.target.value);
              if (errors.value) setErrors((current) => ({ ...current, value: null }));
            }}
          />
        ) : (
          <TextField
            ref={valueInput}
            label={t("wikiEditor.attributes.sheet.value")}
            value={value}
            error={errors.value}
            helper={t("wikiEditor.attributes.sheet.valueHelper")}
            onChange={(event) => {
              setValue(event.target.value);
              if (errors.value) setErrors((current) => ({ ...current, value: null }));
            }}
          />
        )}
      </form>
    </Sheet>
  );
};

export default AddAttributeModal;
