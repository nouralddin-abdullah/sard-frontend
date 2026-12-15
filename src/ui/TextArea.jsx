import { useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "../utils/cx";
import FieldMessage from "./FieldMessage";
import { FLOATING_LABEL, fieldBox } from "./field-styles";

/**
 * A multi-line field (docs/design/web-design-system.md §11.4): the text field's box and floating label. It grows with
 * its text (field-sizing: content) from 120px up to half the screen; where that is unsupported (Firefox, Safari) it
 * starts at four rows and can be resized vertically. Same props as TextField, and:
 *
 * - `singleLine`: one line of text that wraps and grows as it gets longer (a long value stays readable where a text
 *   field would cut it off). It starts as tall as a text field; Enter adds no line break, and a pasted one becomes a
 *   space. Where field-sizing is unsupported, it grows by its scroll height.
 * - `measure(value)`: how the counter and `maxLength` count the text, where the browser's count differs from the API's
 *   (a line break is two characters once a form posts it). The browser then doesn't enforce `maxLength`: the form
 *   checks it and says so.
 */
const fieldSizing = () => typeof CSS !== "undefined" && Boolean(CSS.supports?.("field-sizing", "content"));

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
  singleLine = false,
  measure,
  className,
  ref,
  onKeyDown,
  ...props
}) => {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const [ownLength, setOwnLength] = useState(String(defaultValue ?? "").length);
  const length = measure ? measure(String(value ?? "")) : value !== undefined ? String(value ?? "").length : ownLength;
  const count = showCount && maxLength ? `${length}/${maxLength}` : null;
  const hasMessage = Boolean(error || helper || count);
  const field = useRef(null);

  // A single line that grows, where the browser can't size it to its content.
  useLayoutEffect(() => {
    const element = field.current;
    if (!singleLine || !element || fieldSizing()) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [singleLine, value]);

  return (
    <div className={className}>
      {/* With a label, the box keeps the label's strip above the textarea (pt-7 on the box, not on the textarea), so
          text scrolled up inside the textarea disappears under the strip instead of running behind the label. */}
      <div
        className={cx(fieldBox({ error, disabled }), label && !singleLine && "pt-7")}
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
          rows={singleLine ? 1 : rows}
          placeholder=" "
          value={value}
          defaultValue={defaultValue}
          maxLength={measure ? undefined : maxLength}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          onKeyDown={(event) => {
            if (singleLine && event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
            onKeyDown?.(event);
          }}
          onChange={(event) => {
            if (singleLine && /[\r\n]/.test(event.target.value)) event.target.value = event.target.value.replace(/[\r\n]+/g, " ");
            if (value === undefined) setOwnLength(event.target.value.length);
            onChange?.(event);
          }}
          className={cx(
            "peer block w-full min-w-0 bg-transparent px-4 text-body-lg text-on-surface outline-hidden disabled:text-on-surface/38",
            "supports-[field-sizing:content]:[field-sizing:content]",
            singleLine
              ? // As tall as a text field on one line (56: with a label, 24 above the 25.6 line for it, 6 under), up to
                // 50dvh; the label's strip is the textarea's own padding, so the whole box is its target.
                cx("max-h-[50dvh] min-h-14 resize-none overflow-y-auto", label ? "pt-6 pb-1.5" : "py-4")
              : cx(
                  "resize-y pb-3 supports-[field-sizing:content]:resize-none",
                  // The box stays 120 to 50dvh tall in both cases (the label's strip is 28).
                  label ? "max-h-[calc(50dvh-1.75rem)] min-h-23 pt-0" : "max-h-[50dvh] min-h-30 pt-3"
                )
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
