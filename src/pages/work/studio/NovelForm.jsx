import { useId } from "react";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormAlert from "../../../components/auth/FormAlert";
import CoverPicker from "../../../components/work/CoverPicker";
import ChoiceChips from "../../../ui/ChoiceChips";
import FieldMessage from "../../../ui/FieldMessage";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import GenreChips from "./GenreChips";
import SaveBar from "./SaveBar";
import { SUMMARY_MAX, TITLE_MAX, fieldIds } from "./novel-form.js";

/**
 * A novel's details, for creating one and for editing hers (docs/design/page-inventory.md Phase 5A; the app's novel
 * form): from 1024 two columns, the cover first (240 wide, at the inline start) and the fields beside it; on phones the
 * cover on top. The title and summary with their rules and counts, the genres as chips, and (editing) the status as a
 * choice of two. `errors` are the messages under the fields (the form's rules, or the API's); `alert` the banner for a
 * refusal that belongs to no field; `actions` the buttons of the save bar (sticky at the bottom on phones).
 */
const NovelForm = ({
  idPrefix,
  formRef,
  values,
  onChange,
  errors = {},
  cover,
  onCover,
  currentCoverUrl = null,
  genres = [],
  genresFull = false,
  showStatus = false,
  disabled = false,
  alert,
  note,
  actions,
  onSubmit,
}) => {
  const { t } = useTranslation();
  const ids = fieldIds(idPrefix);
  const coverHeading = useId();
  const statusHeading = useId();
  const statusMessage = useId();

  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <section aria-labelledby={coverHeading} className="flex flex-col gap-3">
          <h2 id={coverHeading} className="text-title-sm text-on-surface max-lg:text-center">
            {t("studio.form.coverLabel")}
          </h2>
          <CoverPicker
            id={ids.cover}
            value={cover}
            onChange={onCover}
            title={values.title.trim()}
            currentUrl={currentCoverUrl}
            disabled={disabled}
            error={errors.cover}
          />
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <TextField
            id={ids.title}
            name="title"
            label={t("studio.form.titleLabel")}
            value={values.title}
            onChange={(event) => onChange({ title: event.target.value })}
            error={errors.title}
            helper={t("studio.form.titleRule")}
            maxLength={TITLE_MAX}
            showCount
            disabled={disabled}
            autoComplete="off"
            dir="auto"
          />
          <TextArea
            id={ids.summary}
            name="summary"
            label={t("studio.form.summaryLabel")}
            value={values.summary}
            onChange={(event) => onChange({ summary: event.target.value })}
            error={errors.summary}
            helper={t("studio.form.summaryRule")}
            maxLength={SUMMARY_MAX}
            showCount
            rows={6}
            disabled={disabled}
            dir="auto"
          />
          <GenreChips
            firstId={ids.genres}
            genres={genres}
            value={values.genreIds}
            onToggle={(id) => onChange({ toggleGenre: id })}
            error={errors.genres}
            full={genresFull}
            disabled={disabled}
          />
          {showStatus && (
            <div className="flex flex-col gap-3">
              <p id={statusHeading} className="text-title-sm text-on-surface">
                {t("studio.form.statusTitle")}
              </p>
              <div id={ids.status}>
                <ChoiceChips
                  labelledBy={statusHeading}
                  value={values.status}
                  onChange={(status) => onChange({ status })}
                  options={[
                    { value: "Ongoing", label: t("ui.novel.status.Ongoing") },
                    { value: "Completed", label: t("ui.novel.status.Completed"), icon: CircleCheck },
                  ]}
                />
              </div>
              <FieldMessage id={statusMessage} error={errors.status} helper={t("studio.form.statusHelp")} />
            </div>
          )}
        </div>
      </div>

      {alert && <FormAlert>{alert}</FormAlert>}

      <SaveBar note={note}>{actions}</SaveBar>
    </form>
  );
};

export default NovelForm;
