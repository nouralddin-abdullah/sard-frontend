import { cx } from "../utils/cx";

/**
 * One radio option (docs/design/web-design-system.md §11.4): a native input drawn as a 20px circle with a 2px
 * outline-strong border; chosen, the border turns on-surface with a 10px on-surface dot (primary, as in the app). It
 * sits in a <label> row at least 48 tall. Group options with RadioGroup (a fieldset and legend); the browser's own
 * arrow keys move between options of one name.
 */
const Radio = ({ label, description, disabled = false, className, ref, ...props }) => (
  <label
    className={cx(
      "flex min-h-12 items-center gap-3 py-2 text-body-lg",
      disabled ? "text-on-surface/38" : "cursor-pointer text-on-surface",
      className
    )}
  >
    <span className="relative inline-flex size-5 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="radio"
        disabled={disabled}
        className="peer size-5 shrink-0 cursor-[inherit] appearance-none rounded-full border-2 border-outline-strong bg-transparent checked:border-on-surface disabled:border-on-surface/12"
        {...props}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute hidden size-2.5 rounded-full bg-on-surface peer-checked:block peer-disabled:bg-on-surface/38"
      />
    </span>
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {description && <span className="text-body-sm text-on-surface-variant">{description}</span>}
    </span>
  </label>
);

export default Radio;
