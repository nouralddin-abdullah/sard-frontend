import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "../utils/cx";
import FieldMessage from "./FieldMessage";
import Icon from "./Icon";
import { fieldBox } from "./field-styles";

/**
 * A select (docs/design/web-design-system.md §11.4): a native <select> drawn as a text field, so phones keep their own
 * picker and color-scheme themes the desktop list. A select always shows a value, so its label sits at the top. Give
 * `options` ([{ value, label, disabled }]) or <option> children.
 */
const Select = ({ label, id, error, helper, options, disabled = false, className, children, ref, ...props }) => {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-message`;
  const hasMessage = Boolean(error || helper);

  return (
    <div className={className}>
      <div className={cx(fieldBox({ error, disabled }), "min-h-14 items-center")}>
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          className={cx(
            "h-14 w-full min-w-0 appearance-none bg-transparent ps-4 pe-12 text-body-lg text-on-surface outline-hidden disabled:text-on-surface/38",
            label ? "pt-6 pb-2" : "py-4"
          )}
          {...props}
        >
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
        {label && (
          <label
            htmlFor={selectId}
            className="pointer-events-none absolute start-4 top-2 text-label-md text-on-surface-variant"
          >
            {label}
          </label>
        )}
        <Icon
          icon={ChevronDown}
          size={20}
          className={cx(
            "pointer-events-none absolute end-4",
            disabled ? "text-on-surface/38" : "text-on-surface-variant"
          )}
        />
      </div>
      <FieldMessage id={messageId} error={error} helper={helper} />
    </div>
  );
};

export default Select;
