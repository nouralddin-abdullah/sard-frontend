import { cx } from "../../../utils/cx";

/**
 * A form's actions (docs/design/web-design-system.md §12, studio forms): on phones a bar stuck to the bottom of the
 * screen while the form is in view (the surface with a hairline above it, the safe area below), the primary button
 * full width; from 1024 a row at the form's end, the primary first. `note` is a line beside the buttons (what is
 * unsaved, or why the button is off). `sticky={false}` keeps it a plain row at every width (a short form in a card).
 */
const SaveBar = ({ note, sticky = true, children, className }) => (
  <div
    data-save-bar=""
    className={cx(
      "flex flex-col gap-2",
      sticky
        ? "sticky bottom-0 z-20 -mx-4 mt-2 border-t border-outline-variant bg-surface px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:flex-row lg:items-center lg:border-t-0 lg:bg-transparent lg:px-0 lg:pt-2 lg:pb-0"
        : "sm:flex-row sm:items-center",
      className
    )}
  >
    {note && <p className={cx("text-body-sm text-on-surface-variant", sticky ? "lg:order-last" : "sm:order-last")}>{note}</p>}
    <div className="flex flex-col gap-2 sm:flex-row">{children}</div>
  </div>
);

export default SaveBar;
