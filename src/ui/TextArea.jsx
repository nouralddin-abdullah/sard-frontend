import { useId, useRef, useState } from "react";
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
  const field = useRef(null);

  return (
    <div className={className}>
      {/* With a label, the box keeps the label's strip above the textarea (pt-7 on the box, not on the textarea), so
          text scrolled up inside the textarea disappears under the strip instead of running behind the label. */}
      <div
        className={cx(fieldBox({ error, disabled }), label && "pt-7")}
        // A press on the label's strip goes to the textarea, as it did when the strip was part of it.
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget || disabled) return;
          event.preventDefault();
          field.current?.focus();
        }}
      >
        <textarea
          ref={(element) => {
            field.current = element;
            if (typeof ref === "function") ref(element);
            else if (ref) ref.current = element;
          }}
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
            "peer block w-full min-w-0 resize-y bg-transparent px-4 pb-3 text-body-lg text-on-surface outline-hidden disabled:text-on-surface/38",
            "supports-[field-sizing:content]:resize-none supports-[field-sizing:content]:[field-sizing:content]",
            // The box stays 120 to 50dvh tall in both cases (the label's strip is 28).
            label ? "max-h-[calc(50dvh-1.75rem)] min-h-23 pt-0" : "max-h-[50dvh] min-h-30 pt-3"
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
