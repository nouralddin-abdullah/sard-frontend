import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { displayNameOf, useGiveBadge } from "../../../hooks/badges/useAdminBadges";
import Button from "../../../ui/Button";
import ChoiceChips from "../../../ui/ChoiceChips";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Sheet from "../../../ui/Sheet";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import { LIMITS, isUnsure, namesTyped } from "./badge-rules";
import { handles, isolated } from "./words";

/**
 * Giving a badge by hand: to whom (user names), up to which level, and a note for the record; then a question that names
 * the badge and the members, since the notice they get can't be taken back. Names nobody has are said under the field,
 * and stay in it to be mended.
 */
const GiveSheet = ({ badge, isShown, to = "", open, onClose }) => {
  const { t } = useTranslation();
  const levelLabel = useId();
  const give = useGiveBadge();
  const [typed, setTyped] = useState(to);
  const [level, setLevel] = useState(1);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isLooking, setIsLooking] = useState(false);
  // Whose the name is, when there is one: a user name alone is easily another's.
  const [displayName, setDisplayName] = useState(null);
  const names = namesTyped(typed);
  const isLeveled = badge.levels.length > 1;
  const who = displayName ? `${isolated(displayName)} (${handles(names)})` : handles(names);

  const ask = async (event) => {
    event.preventDefault();
    if (isLooking) return;
    if (names.length === 0) setProblem(t("admin.badges.give.namesMissing"));
    else if (names.length > LIMITS.names) setProblem(t("admin.badges.give.namesMany"));
    else {
      setProblem(null);
      give.reset();
      setIsLooking(true);
      setDisplayName(names.length === 1 ? await displayNameOf(names[0]) : null);
      setIsLooking(false);
      setIsAsking(true);
    }
  };

  const send = async () => {
    let result;
    try {
      result = await give.mutateAsync({ key: badge.key, userNames: names, level, note: note.trim() });
    } catch {
      return; // Said in the question, which stays open.
    }
    if (result.given.length) toast.success(t("admin.badges.give.done", { who: handles(result.given) }));
    if (result.already.length) toast.info(t("admin.badges.give.already", { who: handles(result.already) }));
    setIsAsking(false);
    if (result.notFound.length === 0) {
      onClose();
      return;
    }
    setTyped(result.notFound.join(" "));
    setProblem(t("admin.badges.give.notFound", { who: handles(result.notFound) }));
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={t("admin.badges.give.title", { name: badge.name })}
        closeOnBackdrop={typed.trim() === "" && note.trim() === ""}
        footer={
          <Button type="submit" form="give-badge" loading={isLooking} keepFocus>
            {t("admin.badges.give.next")}
          </Button>
        }
      >
        <form id="give-badge" noValidate onSubmit={ask} className="flex flex-col gap-5 pt-1 pb-2">
          <TextField
            label={t("admin.badges.give.names")}
            helper={t("admin.badges.give.namesHint")}
            error={problem}
            dir="ltr"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              setProblem(null);
            }}
          />
          {isLeveled && (
            <div className="flex flex-col gap-2">
              <p id={levelLabel} className="text-title-sm text-on-surface">
                {t("admin.badges.give.level")}
              </p>
              <ChoiceChips
                labelledBy={levelLabel}
                value={level}
                onChange={setLevel}
                options={badge.levels.map((one) => ({ value: one.level, label: t("admin.badges.level", { level: one.level }) }))}
              />
              <p className="text-body-sm text-on-surface-variant">{badge.levels[level - 1].did}</p>
            </div>
          )}
          <TextArea
            label={t("admin.badges.give.note")}
            helper={t("admin.badges.give.noteHint")}
            maxLength={LIMITS.note}
            showCount
            singleLine
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </form>
      </Sheet>
      <ConfirmDialog
        open={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={send}
        loading={give.isPending}
        title={t("admin.badges.give.confirmTitle", { count: names.length, name: isolated(badge.name), who, formatted: formatNumber(names.length) })}
        message={
          <>
            <span className="mb-2 block break-words">{t(isLeveled && level > 1 ? "admin.badges.give.whatLevel" : "admin.badges.give.what", { level, who })}</span>
            <span className="block text-title-sm text-on-surface">{t(isShown ? "admin.badges.give.notice" : "admin.badges.give.noNotice")}</span>
          </>
        }
        confirmLabel={t("admin.badges.give.confirm")}
      >
        {give.isError && <FormAlert className="mt-4">{isUnsure(give.error) ? t("admin.badges.unsure") : give.error.message}</FormAlert>}
      </ConfirmDialog>
    </>
  );
};

export default GiveSheet;
