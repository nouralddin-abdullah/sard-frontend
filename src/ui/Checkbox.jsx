import { useEffect, useRef } from "react";
import { Check, Minus } from "lucide-react";
import { cx } from "../utils/cx";
import Icon from "./Icon";

/**
 * A checkbox (docs/design/web-design-system.md §11.4): a native input drawn as a 20px box with a 2px outline-strong
 * border; checked (and indeterminate) it fills with the accent and shows a check (a dash) in on-accent. It always
 * sits in a <label> row at least 48 tall, so the whole row toggles it. `description` adds a line under the label.
 */
const Checkbox = ({ label, description, indeterminate = false, disabled = false, className, ref, ...props }) => {
  const input = useRef(null);

  useEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      className={cx(
        "flex min-h-12 items-center gap-3 py-2 text-body-lg",
        disabled ? "text-on-surface/38" : "cursor-pointer text-on-surface",
        className
      )}
    >
      <span className="relative inline-flex size-5 shrink-0">
        <input
          ref={(element) => {
            input.current = element;
            if (typeof ref === "function") ref(element);
            else if (ref) ref.current = element;
          }}
          type="checkbox"
          disabled={disabled}
          className="peer size-5 shrink-0 cursor-[inherit] appearance-none rounded-[4px] border-2 border-outline-strong bg-transparent checked:border-accent checked:bg-accent indeterminate:border-accent indeterminate:bg-accent disabled:border-on-surface/12 disabled:checked:border-transparent disabled:checked:bg-on-surface/38 disabled:indeterminate:border-transparent disabled:indeterminate:bg-on-surface/38"
          {...props}
        />
        <Icon
          icon={Check}
          size={14}
          strokeWidth={2.5}
          className="pointer-events-none absolute inset-0 m-auto hidden text-on-accent peer-checked:block peer-indeterminate:hidden peer-disabled:text-surface"
        />
        <Icon
          icon={Minus}
          size={14}
          strokeWidth={2.5}
          className="pointer-events-none absolute inset-0 m-auto hidden text-on-accent peer-indeterminate:block peer-disabled:text-surface"
        />
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{label}</span>
        {description && <span className="text-body-sm text-on-surface-variant">{description}</span>}
      </span>
    </label>
  );
};

export default Checkbox;
