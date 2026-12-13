import { useId, useState } from "react";
import { cx } from "../utils/cx";
import FieldMessage from "./FieldMessage";
import { FLOATING_LABEL, fieldBox } from "./field-styles";

/**
 * A multi-line field (docs/design/web-design-system.md §11.4): the text field's box and floating label. It grows with
 * its text (field-sizing: content) from 120px up to half the screen; where that is unsupported (Firefox, Safari) it
 * starts at four rows and can be resized vertically. Same props as TextField.
 */
const TextArea = ({
  label,
  id,
  error,
  helper,
  maxLength,
  showCount = false,
  value,
  defaultValue,
  onChange,
  disabled = false,
  rows = 4,
  className,
  ref,
  ...props
}) => {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const [ownLength, setOwnLength] = useState(String(defaultValue ?? "").length);
  const length = value !== undefined ? String(value ?? "").length : ownLength;
  const count = showCount && maxLength ? `${length}/${maxLength}` : null;
  const hasMessage = Boolean(error || helper || count);

  return (
    <div className={className}>
      <div className={fieldBox({ error, disabled })}>
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          placeholder=" "
          value={value}
          defaultValue={defaultValue}
          maxLength={maxLength}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          onChange={(event) => {
            if (value === undefined) setOwnLength(event.target.value.length);
            onChange?.(event);
          }}
          className={cx(
            "peer block max-h-[50dvh] min-h-30 w-full min-w-0 resize-y bg-transparent px-4 pb-3 text-body-lg text-on-surface outline-hidden disabled:text-on-surface/38",
            "supports-[field-sizing:content]:resize-none supports-[field-sizing:content]:[field-sizing:content]",
            label ? "pt-7" : "pt-3"
          )}
          {...props}
        />
        {label && (
          <label htmlFor={inputId} className={FLOATING_LABEL}>
            {label}
          </label>
        )}
      </div>
      <FieldMessage id={messageId} error={error} helper={helper} count={count} />
    </div>
  );
};

export default TextArea;
