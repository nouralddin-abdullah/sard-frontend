import { CircleAlert } from "lucide-react";
import Icon from "./Icon";

/**
 * The line under a text field, text area or select (docs/design/web-design-system.md §11.4): the error (error colour,
 * with a CircleAlert) or the helper text (on-surface-variant), and a counter such as «120/500» at the end. The field
 * points at it with aria-describedby.
 */
const FieldMessage = ({ id, error, helper, count }) => {
  if (!error && !helper && !count) return null;
  return (
    <div id={id} className="mt-1 flex items-start gap-2 ps-4 pe-4 text-body-sm">
      {error ? (
        <span className="flex min-w-0 flex-1 items-start gap-1 text-error">
          <Icon icon={CircleAlert} size={16} className="mt-0.5" />
          <span>{error}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 text-on-surface-variant">{helper}</span>
      )}
      {count && (
        <bdi dir="ltr" className="shrink-0 text-on-surface-variant tabular-nums">
          {count}
        </bdi>
      )}
    </div>
  );
};

export default FieldMessage;
