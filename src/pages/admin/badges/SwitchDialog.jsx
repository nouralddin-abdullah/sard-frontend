import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useSwitchBadge } from "../../../hooks/badges/useAdminBadges";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import { isUnsure } from "./badge-rules";
import { isolated } from "./words";

/** The question before a badge is switched on or off: what that does to whom, and what can't be undone. */
const SwitchDialog = ({ badge, allOff, readingOff, open, onClose }) => {
  const { t } = useTranslation();
  const change = useSwitchBadge();
  const what = badge.isOn ? "turnOff" : "turnOn";
  const name = isolated(badge.name);
  let message;
  if (badge.isOn) message = t("admin.badges.turnOff.message");
  else if (allOff) message = t("admin.badges.turnOn.allOff");
  else if (readingOff) message = t("admin.badges.turnOn.reading");
  else message = t(badge.counter ? "admin.badges.turnOn.counted" : "admin.badges.turnOn.given");

  const confirm = async () => {
    try {
      await change.mutateAsync({ key: badge.key, isOn: !badge.isOn });
    } catch {
      return; // Said in the dialog, which stays open.
    }
    toast.success(t(`admin.badges.${what}.done`, { name }));
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={confirm}
      loading={change.isPending}
      title={t(`admin.badges.${what}.title`, { name })}
      message={
        <>
          <span className="mb-2 block">{message}</span>
          <span className="block text-title-sm text-on-surface">{t(`admin.badges.${what}.final`)}</span>
        </>
      }
      confirmLabel={t(`admin.badges.${what}.confirm`)}
    >
      {change.isError && (
        <FormAlert className="mt-4">{isUnsure(change.error) ? t("admin.badges.unsure") : change.error.message}</FormAlert>
      )}
    </ConfirmDialog>
  );
};

export default SwitchDialog;
