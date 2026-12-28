import { useId } from "react";
import { useTranslation } from "react-i18next";
import FieldMessage from "../../../ui/FieldMessage";
import TextField from "../../../ui/TextField";

/**
 * A badge's start or its end: a day, and an hour for who wants one (badge-times.js: a day alone is the start of it, or its
 * end). `said` is what is wrong with it, { part: "day" or "time", words }; `reading`, how it will be understood, in words,
 * since the order of day and month in a date field is the browser's. `onLook` is called when a part that was half typed may
 * be whole or empty now, which no change event tells.
 */
const MomentField = ({ name, label, value, helper, reading, said, disabled, onChange, onLook }) => {
  const { t } = useTranslation();
  const id = useId();
  const part = (of) => ({
    value: value[of],
    disabled,
    autoComplete: "off",
    error: said?.part === of ? said.words : undefined,
    "data-part": `${name}.${of}`,
    "aria-describedby": id,
    onChange: (event) => {
      onChange({ ...value, [of]: event.target.value });
      onLook();
    },
    onKeyUp: onLook,
  });
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col">
      <div className="flex flex-wrap gap-2">
        <TextField type="date" label={label} className="min-w-0 grow-3 basis-40" {...part("day")} />
        <TextField type="time" label={t("admin.badges.form.hour")} className="min-w-0 grow-2 basis-28" {...part("time")} />
      </div>
      <FieldMessage
        id={id}
        helper={
          <>
            {reading && <span className="block text-on-surface">{reading}</span>}
            {helper}
          </>
        }
      />
    </div>
  );
};

export default MomentField;
