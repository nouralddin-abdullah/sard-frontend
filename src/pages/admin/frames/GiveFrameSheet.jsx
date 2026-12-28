import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { displayNameOf } from "../../../hooks/badges/useAdminBadges";
import { useGiveFrame } from "../../../hooks/frames/useAdminFrames";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Sheet from "../../../ui/Sheet";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import { LIMITS, namesTyped } from "../badges/badge-rules";
import { failureWords, handles, isolated, whoWords } from "../badges/words";

/**
 * Giving a frame by hand, as a badge is given (badges/GiveSheet): to whom, by user names, with a note for the record; then a
 * question that names the members, since nothing here takes a frame back. Names nobody has stay in the field to be mended.
 */
const GiveFrameSheet = ({ frame, open, onClose }) => {
  const { t } = useTranslation();
  const give = useGiveFrame();
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isLooking, setIsLooking] = useState(false);
  // Whose the name is, when there is one: a user name alone is easily another's.
  const [displayName, setDisplayName] = useState(null);
  const names = namesTyped(typed);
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
      result = await give.mutateAsync({ key: frame.key, userNames: names, note: note.trim() });
    } catch {
      return; // Said in the question, which stays open.
    }
    if (result.given.length) toast.success(t("admin.frames.give.done", { who: whoWords(t, result.given) }));
    if (result.already.length) toast.info(t("admin.frames.give.already", { who: whoWords(t, result.already) }));
    setIsAsking(false);
    if (result.notFound.length === 0) {
      onClose();
      return;
    }
    setTyped(result.notFound.join(" "));
    setProblem(
      result.notFound.length > 3
        ? t("admin.badges.give.notFoundMany", { count: result.notFound.length, formatted: formatNumber(result.notFound.length) })
        : t("admin.badges.give.notFound", { who: handles(result.notFound) })
    );
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={t("admin.badges.give.title", { name: frame.name })}
        closeOnBackdrop={typed.trim() === "" && note.trim() === ""}
        footer={
          <Button type="submit" form="give-frame" loading={isLooking} keepFocus>
            {t("admin.badges.give.next")}
          </Button>
        }
      >
        <form id="give-frame" noValidate onSubmit={ask} className="flex flex-col gap-5 pt-1 pb-2">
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
        title={t("admin.badges.give.confirmTitle", { count: names.length, name: isolated(frame.name), who, formatted: formatNumber(names.length) })}
        message={
          <>
            <span className="mb-2 block break-words">{t("admin.frames.give.what", { who })}</span>
            <span className="block text-title-sm text-on-surface">{t("admin.frames.give.final")}</span>
          </>
        }
        confirmLabel={t("admin.badges.give.confirm")}
      >
        {give.isError && <FormAlert className="mt-4">{failureWords(t, give.error)}</FormAlert>}
      </ConfirmDialog>
    </>
  );
};

export default GiveFrameSheet;
