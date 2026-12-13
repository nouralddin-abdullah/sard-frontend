import { useId } from "react";
import { cx } from "../utils/cx";

/**
 * A switch (docs/design/web-design-system.md §11.4): <button role="switch" aria-checked> as wide as its row, so the
 * whole row (label, description, track) toggles it with a click, Space or Enter. The 52×32 track: off, a
 * surface-container-highest track with a 2px outline-strong border and a 16 thumb at the inline start; on, an accent
 * track with a 24 on-accent thumb at the inline end. The thumb slides over 150ms.
 */
const Switch = ({ label, description, checked = false, onChange, disabled = false, className, ref, ...props }) => {
  const id = useId();
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cx(
        "relative flex min-h-12 w-full items-center gap-4 py-2 text-start",
        disabled ? "cursor-default text-on-surface/38" : "text-on-surface",
        className
      )}
      {...props}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={`${id}-label`} className="text-body-lg">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="text-body-sm text-on-surface-variant">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cx(
          "relative inline-flex h-8 w-13 shrink-0 items-center rounded-full border-2 transition-colors duration-150 ease-out-cubic",
          checked ? "border-accent bg-accent" : "border-outline-strong bg-surface-container-highest",
          disabled && (checked ? "border-transparent bg-on-surface/12" : "border-on-surface/12")
        )}
      >
        <span
          className={cx(
            "flex size-7 items-center justify-center transition-[translate] duration-150 ease-out-cubic",
            checked && "translate-x-5 rtl:-translate-x-5"
          )}
        >
          <span
            className={cx(
              // 24 on, 16 off: one size scaled, so only transform and colour animate (§13).
              "size-6 rounded-full transition-[scale,background-color] duration-150 ease-out-cubic",
              checked ? "bg-on-accent" : "scale-[0.6667] bg-outline-strong",
              disabled && "bg-on-surface/38"
            )}
          />
        </span>
      </span>
    </button>
  );
};

export default Switch;
