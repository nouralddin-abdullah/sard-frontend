import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, ImagePlus, Save, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { DEFAULT_ICON, VALID_ICON_IDS } from "../../../constants/category-icons";
import { useCreateEntity } from "../../../hooks/entity/useCreateEntity";
import { useUpdateEntity } from "../../../hooks/entity/useUpdateEntity";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import Select from "../../../ui/Select";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import SaveBar from "../../work/studio/SaveBar";
import EntryPicture from "../wiki/EntryPicture";
import { sectionNames as namesOf, sameSectionName, sectionIconId, sectionName } from "../wiki/wiki";
import EditorSection from "./EditorSection";
import {
  LIMITS,
  PICTURE_ACCEPT,
  SECTION_PLACEHOLDER,
  apiLength,
  changedDetails,
  detailsFields,
  detailsOf,
  detailsProblems,
  pictureProblem,
  rebaseDetails,
  resolveSection,
} from "./entry-edit.js";
import { failureText } from "./failure";

// The select's «قسم جديد…» (no section is named so: a name never starts with spaces).
const NEW_SECTION = "  new section";
const FIELD_OF = { Name: "name", Section: "section", Role: "role", ShortDescription: "shortDescription", Description: "description", ImageFile: "picture" };
const ORDER = ["name", "section", "role", "shortDescription", "description", "picture"];

/**
 * The icon a move sends, so the section keeps the icon the wiki shows (a section's icon is its oldest row's, and the
 * entry may be older than the section's placeholder): the section's own (or the one the wiki gives its name), the
 * default for a section this save made, else none.
 */
const moveIcon = (sections, name, created) => {
  if (created) return DEFAULT_ICON;
  const section = (Array.isArray(sections) ? sections : []).find((item) => sameSectionName(sectionName(item), name));
  const icon = section ? sectionIconId(section) : null;
  return icon && VALID_ICON_IDS.includes(icon) ? icon : null;
};

/**
 * «التفاصيل الأساسية» of the entry editor (docs/design/page-inventory.md Phase 5C): the picture (240 at the start from
 * lg; a new one is uploaded with the save), the name, the section, the role, the short description and the
 * description, saved together by «حفظ التفاصيل» (in a bar stuck to the bottom of a phone's screen). A save sends only
 * the fields that changed (the API applies only those, so nothing else is reverted); the fields she hasn't touched
 * follow the entry when it is read again.
 *
 * The section is a move, never a rename (the API acts on this entry's row only; the wiki's section sheet renames an
 * empty section): an existing section by its stored name, or «قسم جديد…», whose name is checked as the wiki's sheet
 * checks one (required, 50 at most, not a name the wiki has, Arabic forms aside) and which is made as that sheet makes
 * one (its "_section_" row, the default icon) before the entry moves into it; never while the wiki's sections can't be
 * read (it could make a second section by a name the wiki has). A move sends the section's icon too (moveIcon). A role
 * or a description once written isn't emptied from here (the API before backend #98 ignores an empty field, and the
 * editor can't tell which API it has): she is told so instead of a save that may change nothing. The descriptions'
 * lengths count a line break as two, as the API does (apiLength), and say so as she types. A failed save keeps
 * everything she typed and says why, under the field the API named or above the bar.
 */
const DetailsSection = ({ novelId, entityId, entity, dataUpdatedAt, sections, refetchSections, run, busy, onDirty, doublesMessage }) => {
  const { t } = useTranslation();
  const formId = useId();
  const pictureLabelId = useId();
  const updateEntity = useUpdateEntity();
  const createEntity = useCreateEntity();
  const [baseline, setBaseline] = useState(() => detailsOf(entity));
  const [values, setValues] = useState(() => detailsOf(entity));
  const [newSection, setNewSection] = useState(null); // the typed name while «قسم جديد…» is chosen
  const [picture, setPicture] = useState(null); // { file, url }
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const inputs = useRef({});
  const fileInput = useRef(null);
  const chooser = useRef(null);
  const saving = busy === "details";

  const [seen, setSeen] = useState(dataUpdatedAt);
  if (seen !== dataUpdatedAt) {
    // The entry was read again (saved here, or changed elsewhere): the fields she hasn't touched follow it.
    setSeen(dataUpdatedAt);
    const server = detailsOf(entity);
    setValues(rebaseDetails(values, baseline, server));
    setBaseline(server);
  }

  // The new picture's preview lives as long as it is chosen.
  useEffect(() => () => picture && URL.revokeObjectURL(picture.url), [picture]);

  const names = namesOf(sections);
  const options = [...new Set([...names, ...(baseline.section ? [baseline.section] : [])])].filter(
    (name) => !name.startsWith(SECTION_PLACEHOLDER)
  );
  const changes = changedDetails(values, baseline);
  const dirty = Object.keys(changes).length > 0 || Boolean(picture) || (newSection !== null && newSection.trim() !== "");
  useEffect(() => onDirty("details", dirty), [onDirty, dirty]);

  const set = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: null }));
  };

  // Over the limit as the API counts it, said as she types (a save is refused until it fits).
  const over = (field) => (apiLength(values[field]) > LIMITS[field] ? problemText(field, "tooLong") : null);

  const problemText = (field, problem) => {
    if (!problem) return null;
    if (problem === "tooLong") return t("wikiEditor.details.problems.tooLong", { max: LIMITS[field] });
    if (field === "section" && problem === "exists") {
      return t("wikiEditor.details.problems.sectionExists", { section: resolveSection(newSection, names).name });
    }
    return t(`wikiEditor.details.problems.${field === "section" ? `section_${problem}` : field === "name" ? `name_${problem}` : problem}`);
  };

  const focusFirst = (found) => {
    const field = ORDER.find((key) => found[key]);
    if (field === "picture") chooser.current?.focus();
    else inputs.current[field === "section" && newSection !== null ? "newSection" : field]?.focus();
  };

  const pick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = pictureProblem(file);
    if (problem) {
      setErrors((current) => ({
        ...current,
        picture: t(problem === "type" ? "wiki.entrySheet.pictureType" : "wiki.entrySheet.pictureTooLarge"),
      }));
      return;
    }
    setErrors((current) => ({ ...current, picture: null }));
    setPicture({ file, url: URL.createObjectURL(file) });
  };

  const discard = () => {
    setValues(baseline);
    setNewSection(null);
    setPicture(null);
    setErrors({});
    setAlert(null);
  };

  const save = (event) => {
    event.preventDefault();
    return run("details", async () => {
      setAlert(null);
      const found = detailsProblems(values, baseline, { newSection, sectionNames: names });
      const texts = Object.fromEntries(Object.entries(found).map(([field, problem]) => [field, problemText(field, problem)]));
      setErrors(texts);
      if (Object.keys(found).length > 0) {
        focusFirst(found);
        return;
      }

      // What this save sends, as it is now: anything she changes while it is on its way stays hers, unsaved.
      const typed = newSection;
      const pictureSent = picture;
      // A new section: asked again first (one made meanwhile is used as it is), then made as the wiki makes one.
      let section = values.section;
      let created = null;
      let list = sections;
      if (typed !== null) {
        const { data: fresh } = await refetchSections();
        // Unknown, the typed name could be one the wiki has: no section is made blind.
        if (!Array.isArray(fresh?.sections)) {
          setAlert(t("wikiEditor.details.sectionsUnknown"));
          return;
        }
        list = fresh.sections;
        const resolved = resolveSection(typed, namesOf(list));
        section = resolved.name;
        if (!resolved.existing) {
          const row = new FormData();
          row.append("Name", `${SECTION_PLACEHOLDER}${resolved.name}`);
          row.append("Section", resolved.name);
          row.append("Icon", DEFAULT_ICON);
          try {
            await createEntity.mutateAsync({ novelId, data: row });
          } catch (error) {
            setAlert(failureText(t, error, t("wikiEditor.details.sectionFailed")));
            return;
          }
          created = resolved.name;
        }
      }

      // The section chosen in the list, or the one typed: it moves the entry once saved.
      const settle = () => {
        if (typed === null) return;
        setNewSection((current) => (current === typed ? null : current));
        setValues((current) => ({ ...current, section }));
      };
      const sent = changedDetails({ ...values, section }, baseline);
      if (Object.keys(sent).length === 0 && !pictureSent) {
        settle();
        toast.info(t("wikiEditor.details.nothingChanged"));
        return;
      }
      const form = new FormData();
      for (const [name, value] of detailsFields(sent)) form.append(name, value);
      if ("section" in sent) {
        const icon = moveIcon(list, sent.section, created);
        if (icon) form.append("Icon", icon);
      }
      if (pictureSent) form.append("ImageFile", pictureSent.file);
      try {
        await updateEntity.mutateAsync({ novelId, entityId, data: form });
      } catch (error) {
        if (created) {
          // The section exists now: the field shows it chosen, and a second save only moves the entry.
          setNewSection(null);
          setValues((current) => ({ ...current, section: created }));
        }
        const fieldErrors = {};
        for (const [key, messages] of Object.entries(error?.details?.validationErrors ?? {})) {
          const field = FIELD_OF[key] ?? FIELD_OF[Object.keys(FIELD_OF).find((name) => name.toLowerCase() === key.toLowerCase())];
          const message = Array.isArray(messages) ? messages.find((item) => /[؀-ۿ]/.test(item)) : null;
          if (field && message) fieldErrors[field] = message;
        }
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          focusFirst(fieldErrors);
        }
        const reason =
          error?.status >= 500 && doublesMessage ? doublesMessage : failureText(t, error, t("wikiEditor.details.failed"));
        setAlert(created ? t("wikiEditor.details.sectionMadeMoveFailed", { section: created, reason }) : reason);
        return;
      }
      setBaseline((current) => ({ ...current, ...sent }));
      settle();
      setPicture((current) => (current === pictureSent ? null : current));
      toast.success(t("wikiEditor.details.saved"));
    });
  };

  const shown = picture?.url ?? entity.imageUrl ?? null;

  return (
    <EditorSection id="details" title={t("wikiEditor.details.title")} unsaved={dirty}>
      <form
        id={formId}
        onSubmit={save}
        noValidate
        className="flex flex-col gap-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10"
      >
        <div className="flex items-start gap-4 lg:flex-col lg:gap-3">
          <div className="w-24 shrink-0 sm:w-32 lg:w-60">
            <EntryPicture src={shown} alt={picture ? t("wikiEditor.details.pictureNew") : ""} width={240} height={320} priority />
          </div>
          <div className="flex min-w-0 flex-col items-start gap-2">
            <span id={pictureLabelId} className="text-title-sm text-on-surface">
              {t("wikiEditor.details.picture")}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                ref={chooser}
                variant="tonal"
                size="compact"
                icon={ImagePlus}
                aria-describedby={pictureLabelId}
                disabled={saving}
                onClick={() => fileInput.current?.click()}
              >
                {shown ? t("wikiEditor.details.changePicture") : t("wikiEditor.details.choosePicture")}
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept={PICTURE_ACCEPT}
                onChange={pick}
                tabIndex={-1}
                aria-hidden="true"
                className="hidden"
              />
              {picture && (
                <Button variant="text" size="compact" disabled={saving} onClick={() => setPicture(null)}>
                  {t("wikiEditor.details.undoPicture")}
                </Button>
              )}
            </div>
            <p className="text-body-sm text-on-surface-variant">
              {picture ? t("wikiEditor.details.pictureWaits") : t("wikiEditor.pictureRules")}
            </p>
            {errors.picture && (
              <p role="alert" className="flex items-start gap-1 text-body-sm text-error">
                <Icon icon={CircleAlert} size={16} className="mt-0.5" />
                {errors.picture}
              </p>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <TextField
            ref={(element) => (inputs.current.name = element)}
            label={t("wikiEditor.details.name")}
            value={values.name}
            maxLength={LIMITS.name}
            required
            error={errors.name}
            onChange={(event) => set("name", event.target.value)}
          />
          <div className="flex flex-col gap-3">
            <Select
              ref={(element) => (inputs.current.section = element)}
              label={t("wikiEditor.details.section")}
              value={newSection !== null ? NEW_SECTION : values.section}
              error={newSection === null ? errors.section : null}
              helper={newSection === null ? t("wikiEditor.details.sectionHelper") : null}
              onChange={(event) => {
                const value = event.target.value;
                setErrors((current) => ({ ...current, section: null }));
                if (value === NEW_SECTION) {
                  setNewSection("");
                  requestAnimationFrame(() => inputs.current.newSection?.focus());
                } else {
                  setNewSection(null);
                  set("section", value);
                }
              }}
            >
              {options.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={NEW_SECTION}>{t("wikiEditor.details.newSectionOption")}</option>
            </Select>
            {newSection !== null && (
              <TextField
                ref={(element) => (inputs.current.newSection = element)}
                label={t("wikiEditor.details.newSection")}
                value={newSection}
                maxLength={LIMITS.section}
                showCount
                required
                error={errors.section}
                helper={t("wikiEditor.details.newSectionHelper")}
                onChange={(event) => {
                  setNewSection(event.target.value);
                  if (errors.section) setErrors((current) => ({ ...current, section: null }));
                }}
              />
            )}
          </div>
          <TextField
            ref={(element) => (inputs.current.role = element)}
            label={t("wikiEditor.details.role")}
            value={values.role}
            maxLength={LIMITS.role}
            error={errors.role}
            helper={t("wikiEditor.details.roleHelper")}
            onChange={(event) => set("role", event.target.value)}
          />
          <TextArea
            ref={(element) => (inputs.current.shortDescription = element)}
            label={t("wikiEditor.details.shortDescription")}
            value={values.shortDescription}
            maxLength={LIMITS.shortDescription}
            measure={apiLength}
            showCount
            rows={3}
            error={errors.shortDescription ?? over("shortDescription")}
            onChange={(event) => set("shortDescription", event.target.value)}
          />
          <TextArea
            ref={(element) => (inputs.current.description = element)}
            label={t("wikiEditor.details.description")}
            value={values.description}
            maxLength={LIMITS.description}
            measure={apiLength}
            showCount
            rows={6}
            error={errors.description ?? over("description")}
            helper={t("wikiEditor.details.descriptionHelper")}
            onChange={(event) => set("description", event.target.value)}
          />
          {alert && (
            <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
              {alert}
            </p>
          )}
        </div>

        <SaveBar note={dirty ? t("wikiEditor.details.unsaved") : null} className="lg:col-start-2">
          <Button type="submit" icon={Save} loading={saving} disabled={Boolean(busy) && !saving} className="w-full sm:w-auto">
            {t("wikiEditor.details.save")}
          </Button>
          {dirty && (
            <Button variant="text" icon={Undo2} mirror onClick={discard} disabled={saving} className="w-full sm:w-auto">
              {t("wikiEditor.details.discard")}
            </Button>
          )}
        </SaveBar>
      </form>
    </EditorSection>
  );
};

export default DetailsSection;
