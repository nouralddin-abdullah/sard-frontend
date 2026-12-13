import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import Pill from "../Pill";

const KNOWN = ["Ongoing", "Completed", "Hiatus"];

/**
 * A novel's status (docs/design/web-design-system.md §11.8): a neutral Pill. «مكتملة» has a check (success is an icon
 * and text, never green); «مستمرة» and «متوقفة» are plain. `status` is the API's value (Ongoing, Completed, Hiatus).
 */
const StatusPill = ({ status, className }) => {
  const { t } = useTranslation();
  if (!KNOWN.includes(status)) return null;
  return (
    <Pill icon={status === "Completed" ? CircleCheck : undefined} className={className}>
      {t(`ui.novel.status.${status}`)}
    </Pill>
  );
};

export default StatusPill;
