import { Info } from "lucide-react";
import Icon from "../../../ui/Icon";

/** Something the admin should know before anything else here. */
const Notice = ({ title, children, action }) => (
  <div className="flex items-start gap-3 rounded-card bg-surface-container p-4">
    <Icon icon={Info} size={20} className="mt-0.5 text-on-surface-variant" />
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
      {title && <p className="text-title-sm text-on-surface">{title}</p>}
      <p className="text-body-md text-on-surface-variant">{children}</p>
      {action}
    </div>
  </div>
);

export default Notice;
