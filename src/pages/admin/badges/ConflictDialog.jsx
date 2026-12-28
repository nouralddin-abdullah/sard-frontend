import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import { isolated } from "./words";

const LABELS = {
  name: "admin.badges.form.name",
  description: "admin.badges.form.description",
  group: "admin.badges.groups.label",
  order: "admin.badges.form.order",
  hidden: "admin.badges.form.hidden",
  counter: "admin.badges.form.counter",
  starts: "admin.badges.form.starts",
  ends: "admin.badges.form.ends",
};

/**
 * The badge was changed from somewhere else after this form was opened (`parts`, badge-rules' changedParts): which of the
 * two stays is hers to say, and until then nothing is saved and nothing she typed is lost.
 */
const ConflictDialog = ({ name, parts, open, loading, onClose, onTakeStored, onKeepMine }) => {
  const { t } = useTranslation();
  const changed = parts.map((part) => (typeof part === "number" ? t("admin.badges.level", { level: part }) : t(LABELS[part]))).join("، ");
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onKeepMine}
      loading={loading}
      title={t("admin.badges.conflict.title", { name: isolated(name) })}
      message={
        <>
          <span className="mb-2 block">{t("admin.badges.conflict.what", { parts: changed })}</span>
          <span className="block">{t("admin.badges.conflict.choice")}</span>
        </>
      }
      cancelLabel={t("admin.badges.conflict.back")}
      confirmLabel={t("admin.badges.conflict.keepMine")}
    >
      <Button variant="outlined" size="compact" disabled={loading} onClick={onTakeStored} className="mt-4">
        {t("admin.badges.conflict.takeStored")}
      </Button>
    </ConfirmDialog>
  );
};

export default ConflictDialog;
