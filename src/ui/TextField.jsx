import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import FieldMessage from "./FieldMessage";
import IconButton from "./IconButton";
import { FLOATING_LABEL, fieldBox } from "./field-styles";

/**
 * A text field (docs/design/web-design-system.md §11.4): filled, with the label floating inside as in the app. Errors
 * draw a 1px error ring (1.5 focused), set aria-invalid and show the message under the field; `helper` text and a
 * counter («120/500», with `maxLength` and `showCount`) share that line. type="password" adds the eye button.
 * Controlled or not, like an <input>; `onChange` gets the input event. An `aria-describedby` of the caller's (a line
 * above the field that says what to type) is read before that line.
 */
const TextField = ({
  label,
  id,
  type = "text",
  error,
  helper,
  maxLength,
  showCount = false,
  value,
  defaultValue,
  onChange,
  disabled = false,
  className,
  ref,
  "aria-describedby": describedBy,
  ...props
}) => {
  const { t } = useTranslation();
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const [revealed, setRevealed] = useState(false);
  const [ownLength, setOwnLength] = useState(String(defaultValue ?? "").length);
  const password = type === "password";
  const length = value !== undefined ? String(value ?? "").length : ownLength;
  const count = showCount && maxLength ? `${length}/${maxLength}` : null;
  const hasMessage = Boolean(error || helper || count);
  const describedByIds = [describedBy, hasMessage ? messageId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <div className={cx(fieldBox({ error, disabled }), "min-h-14 items-center")}>
        <input
          ref={ref}
          id={inputId}
          type={password && revealed ? "text" : type}
          placeholder=" "
          value={value}
          defaultValue={defaultValue}
          maxLength={maxLength}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedByIds}
          onChange={(event) => {
            if (value === undefined) setOwnLength(event.target.value.length);
            onChange?.(event);
          }}
          className={cx(
            "peer h-14 w-full min-w-0 bg-transparent ps-4 text-body-lg text-on-surface outline-hidden disabled:text-on-surface/38",
            label ? "pt-6 pb-2" : "py-4",
            password ? "pe-2" : "pe-4"
          )}
          {...props}
        />
        {label && (
          <label htmlFor={inputId} className={FLOATING_LABEL}>
            {label}
          </label>
        )}
        {password && (
          <IconButton
            icon={revealed ? EyeOff : Eye}
            size="compact"
            label={t("ui.field.showPassword")}
            pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed((shown) => !shown)}
            className="me-2"
          />
        )}
      </div>
      <FieldMessage id={messageId} error={error} helper={helper} count={count} />
    </div>
  );
};

export default TextField;
