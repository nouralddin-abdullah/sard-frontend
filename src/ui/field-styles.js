import { cx } from "../utils/cx";

// The floating label (docs/design/web-design-system.md §11.4): body-lg in the middle while the field is empty, label-md
// at the top once it is focused, filled or autofilled. It moves with translate and scale only (never top or font-size),
// from its inline-start corner.
export const FLOATING_LABEL =
  "pointer-events-none absolute start-4 top-4 max-w-[calc(100%-2rem)] truncate text-body-lg font-normal text-on-surface-variant transition-[translate,scale] duration-150 ease-out-cubic ltr:origin-top-left rtl:origin-top-right " +
  "peer-focus:-translate-y-2 peer-focus:scale-[0.78125] peer-focus:font-bold " +
  "peer-not-placeholder-shown:-translate-y-2 peer-not-placeholder-shown:scale-[0.78125] peer-not-placeholder-shown:font-bold " +
  "peer-autofill:-translate-y-2 peer-autofill:scale-[0.78125] peer-autofill:font-bold";

/**
 * The filled box shared by the text field, text area and select (`field`: surface-container-high in dark, a step darker
 * in light, so it stands out on a card: D19): a ring inside it marks focus and errors.
 */
export const fieldBox = ({ error, disabled }) =>
  cx(
    "relative flex rounded-input",
    disabled ? "bg-on-surface/12" : "bg-field",
    error
      ? "inset-ring inset-ring-error focus-within:inset-ring-[1.5px]"
      : "focus-within:inset-ring focus-within:inset-ring-outline-strong"
  );
