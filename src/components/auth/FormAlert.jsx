import { CircleAlert } from "lucide-react";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

/**
 * A form's send failed (docs/design/web-design-system.md §11.12, the inline error banner): error-container with
 * on-error-container text, radius 14, role="alert" (the specs find it by role), the reason in the API's Arabic words.
 * `action` (a link such as «مراسلة الدعم») sits under the text.
 */
const FormAlert = ({ children, action, className }) => (
  <div
    role="alert"
    className={cx("flex items-start gap-2 rounded-input bg-error-container p-3 text-on-error-container", className)}
  >
    <Icon icon={CircleAlert} size={20} className="mt-0.5" />
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
      <p className="text-body-md">{children}</p>
      {action}
    </div>
  </div>
);

export default FormAlert;
