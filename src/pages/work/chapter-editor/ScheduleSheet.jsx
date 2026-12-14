import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Sheet from "../../../ui/Sheet";
import TextField from "../../../ui/TextField";
import { fromLocalInput, scheduleProblem, suggestedSchedule, toLocalInput } from "./chapter-draft";

/** The form inside the sheet: remounted each time the sheet opens (its `key`), so it starts from the chapter's time. */
const ScheduleForm = ({ formId, current, hiddenNovel, withChanges, onSubmit }) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(() => toLocalInput(current ?? suggestedSchedule()));
  const [problem, setProblem] = useState(null);
  const notes = [
    t("studio.editor.scheduleStaysDraft"),
    hiddenNovel ? t("studio.editor.scheduleHiddenNovel") : t("studio.editor.scheduleNotifies"),
    t("studio.editor.scheduleMayBeLate"),
    withChanges && t("studio.editor.scheduleWithChanges"),
  ].filter(Boolean);

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const issue = scheduleProblem(value);
        setProblem(issue);
        if (!issue) onSubmit(fromLocalInput(value).toISOString());
      }}
      className="flex flex-col gap-4 pt-2"
    >
      <TextField
        type="datetime-local"
        label={t("studio.editor.scheduleLabel")}
        value={value}
        min={toLocalInput(Date.now() + 60e3)}
        dir="ltr"
        error={problem ? t(problem === "past" ? "studio.editor.schedulePast" : "studio.editor.scheduleRequired") : null}
        onChange={(event) => {
          setValue(event.target.value);
          setProblem(null);
        }}
        className="[&_input]:text-end"
      />
      <ul className="flex list-disc flex-col gap-1 ps-5 text-body-md text-on-surface-variant">
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </form>
  );
};

/**
 * «جدولة النشر» (#77; the app's schedule sheet): the day and hour the draft publishes itself, in her time zone, sent in
 * UTC. It says what scheduling means (a draft until then, the readers told when it comes out, or nothing for a hidden
 * novel; a little late at worst) and that her unsaved changes go with it. A time now or past is refused here as the API
 * refuses it (PublishAtInPast). `current` is the chapter's time when it is scheduled already («تغيير الموعد»).
 * `onSubmit(iso)` sends it; `busy` while it is on its way (the sheet stays, its button spins).
 */
const ScheduleSheet = ({ open, openKey, current, hiddenNovel, withChanges, busy, onClose, onSubmit, returnFocusTo }) => {
  const { t } = useTranslation();
  const formId = useId();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={current ? t("studio.editor.scheduleTitleChange") : t("studio.editor.scheduleTitle")}
      size="sm"
      closeOnBackdrop={false}
      dismissible={!busy}
      returnFocusTo={returnFocusTo}
      footer={
        <>
          <Button variant="text" onClick={busy ? undefined : onClose} aria-disabled={busy || undefined}>
            {t("ui.cancel")}
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            {current ? t("studio.editor.scheduleMove") : t("studio.editor.scheduleConfirm")}
          </Button>
        </>
      }
    >
      <ScheduleForm
        key={openKey}
        formId={formId}
        current={current}
        hiddenNovel={hiddenNovel}
        withChanges={withChanges}
        onSubmit={onSubmit}
      />
    </Sheet>
  );
};

export default ScheduleSheet;
