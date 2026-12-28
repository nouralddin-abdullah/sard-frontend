import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useTakeBadge } from "../../../hooks/badges/useAdminBadges";
import ChoiceChips from "../../../ui/ChoiceChips";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import TextArea from "../../../ui/TextArea";
import { LIMITS, isUnsure } from "./badge-rules";
import { handles, isolated } from "./words";

/** The question before a badge is taken back from a member: all of it or from a level up, what goes, and what can't be undone. */
const TakeDialog = ({ badge, holder, open, onClose, returnFocusTo }) => {
  const { t } = useTranslation();
  const levelLabel = useId();
  const take = useTakeBadge();
  const [level, setLevel] = useState(1);
  const [note, setNote] = useState("");
  const who = isolated(holder.displayName || holder.userName);
  const name = isolated(badge.name);
  const handle = handles([holder.userName]);

  const send = async () => {
    let result;
    try {
      result = await take.mutateAsync({ key: badge.key, userNames: [holder.userName], level, note: note.trim() });
    } catch {
      return; // Said in the dialog, which stays open.
    }
    if (result.taken.length) toast.success(t("admin.badges.take.done", { who }));
    else if (result.hadNot.length) toast.info(t("admin.badges.take.hadNot", { who }));
    else toast.error(t("admin.badges.give.notFound", { who: handle }));
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={send}
      loading={take.isPending}
      destructive
      returnFocusTo={returnFocusTo}
      title={t("admin.badges.take.title", { name, who })}
      message={
        <>
          <span className="mb-2 block">{t(level > 1 ? "admin.badges.take.messageLevel" : "admin.badges.take.message", { name, who, handle, level })}</span>
          <span className="block text-title-sm text-on-surface">{t("admin.badges.take.final")}</span>
        </>
      }
      confirmLabel={t("admin.badges.take.confirm")}
    >
      <div className="mt-4 flex flex-col gap-4">
        {holder.level > 1 && (
          <div className="flex flex-col gap-3">
            <p id={levelLabel} className="text-title-sm text-on-surface">
              {t("admin.badges.take.from")}
            </p>
            <ChoiceChips
              labelledBy={levelLabel}
              value={level}
              onChange={take.isPending ? () => {} : setLevel}
              options={Array.from({ length: holder.level }, (_, index) => ({
                value: index + 1,
                label: index === 0 ? t("admin.badges.take.all") : t("admin.badges.take.fromLevel", { level: index + 1 }),
              }))}
            />
          </div>
        )}
        <TextArea
          label={t("admin.badges.take.note")}
          helper={t("admin.badges.take.noteHint")}
          maxLength={LIMITS.note}
          showCount
          singleLine
          value={note}
          disabled={take.isPending}
          onChange={(event) => setNote(event.target.value)}
        />
        {take.isError && <FormAlert>{isUnsure(take.error) ? t("admin.badges.unsure") : take.error.message}</FormAlert>}
      </div>
    </ConfirmDialog>
  );
};

export default TakeDialog;
