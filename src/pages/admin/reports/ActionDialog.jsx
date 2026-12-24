import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useResolveReport } from "../../../hooks/moderation/useAdminReports";
import ChoiceChips from "../../../ui/ChoiceChips";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import TextField from "../../../ui/TextField";
import { formatDayTime } from "../../../ui/format";
import { toUtcIso } from "../../../utils/date";
import {
  LIST_ID,
  MAX_DAYS,
  daysTyped,
  footerId,
  isDeletedUser,
  isListStale,
  isSaid,
  kindKey,
  refusalOf,
  saidParts,
  wordsOf,
} from "./report-model";

const DAY = 24 * 60 * 60 * 1000;
const LENGTHS = [1, 3, 7, 30];
const OTHER_LENGTH = "other";
const FOR_GOOD = "forGood";

/** A name inside a sentence: kept apart, so that a Latin one doesn't turn the words around it. */
const isolated = (text) => `\u2068${text}\u2069`;

/** What it is about, in a few words: what Sardawi said and not what he was asked, for anybody else their own words. */
const gist = (target) => {
  const { text } = wordsOf(target);
  if (!isSaid(target.type)) return text;
  const { asked, told, novels } = saidParts(target.type, text);
  return told || novels?.map((novel) => novel.title ?? novel.why).filter(Boolean).join("، ") || asked;
};

/** How long: a few lengths, one of her own in days, or for good. Nothing is chosen until it is pressed. */
const SuspensionLength = ({ length, onLength, typed, onTyped, disabled }) => {
  const { t } = useTranslation();
  const isWrong = typed.trim() !== "" && daysTyped(typed) === null;
  return (
    <div className="mt-4 flex flex-col gap-4">
      <p id="suspension-length" className="text-title-sm text-on-surface">
        {t("reports.suspend.howLong")}
      </p>
      <ChoiceChips
        labelledBy="suspension-length"
        value={length}
        onChange={disabled ? () => {} : onLength}
        options={[
          ...LENGTHS.map((days) => ({ value: days, label: t("reports.suspend.days", { count: days }) })),
          { value: OTHER_LENGTH, label: t("reports.suspend.otherLength") },
          { value: FOR_GOOD, label: t("reports.suspend.forGood") },
        ]}
      />
      {length === OTHER_LENGTH && (
        <TextField
          label={t("reports.suspend.daysField")}
          inputMode="numeric"
          autoComplete="off"
          value={typed}
          onChange={(event) => onTyped(event.target.value)}
          disabled={disabled}
          helper={t("reports.suspend.daysHint", { max: MAX_DAYS })}
          error={isWrong ? t("reports.suspend.daysWrong", { max: MAX_DAYS }) : undefined}
        />
      )}
    </div>
  );
};

/**
 * The question before an action: what will happen, to whom, which other reports it closes and what can't be undone, with
 * a few words of what it is about. A suspension asks how long, and a novel's removal asks for a word to be typed first.
 * It is sent once; a refusal is said here in plain words and leaves the dialog open. `onDone(result)` when the server has
 * done it, `onStale()` when it closes after a failure that may have changed the list.
 */
const ActionDialog = ({ report, action, open, onClose, onDone, onStale }) => {
  const { t } = useTranslation();
  const resolve = useResolveReport();
  const sending = useRef(false);
  const done = useRef(false);
  const [failure, setFailure] = useState(null);
  const [length, setLength] = useState(null);
  const [typed, setTyped] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [word, setWord] = useState("");

  const { target } = report;
  const kind = kindKey(target.type);
  const owner = target.owner;
  const name = isolated((!isDeletedUser(owner) && (owner?.displayName || owner?.userName)) || t("reports.deletedUser"));
  const title = isolated(target.currentExcerpt || wordsOf(target).text);
  const suspends = action === "SuspendUser";
  const removes = action === "RemoveContent";
  const removesNovel = removes && kind === "Novel";

  const days = length === OTHER_LENGTH ? daysTyped(typed) : typeof length === "number" ? length : null;
  const isLengthChosen = days !== null || length === FOR_GOOD;
  // The server never shortens a suspension that is running.
  const until = Math.max(now + days * DAY, Date.parse(toUtcIso(owner?.suspendedUntil) ?? "") || 0);
  const isReportOpen = report.status === "Open";

  const lines = [];
  if (removes) {
    lines.push(t(`reports.kinds.${kind}.removes`, { name, title }));
  } else if (suspends) {
    if (length === FOR_GOOD) lines.push(t("reports.suspend.signsOutForGood", { name }));
    else if (days) lines.push(t("reports.suspend.signsOutUntil", { name, date: formatDayTime(until) }));
    else lines.push(t("reports.suspend.signsOut", { name }));
    lines.push(t("reports.suspend.keeps"));
    if (owner?.isSuspended && owner.suspendedUntil) {
      lines.push(t("reports.suspend.already", { date: formatDayTime(owner.suspendedUntil) }));
    }
  } else {
    lines.push(target.isDeleted ? t("reports.dismiss.gone") : t(`reports.kinds.${kind}.stays`, { name, title }));
  }
  if (isReportOpen) lines.push(t("reports.closesOthers", { count: Math.max(0, report.openReportsOnTarget - 1) }));
  else if (report.openReportsOnTarget > 0) lines.push(t("reports.closesOpen"));
  const final = t(suspends ? "reports.suspend.final" : removes ? "reports.remove.final" : "reports.dismiss.final");

  let question = t("reports.dismiss.title");
  let confirmLabel = t("reports.dismiss.confirm");
  if (removes) {
    question = t(`reports.kinds.${kind}.removeTitle`);
    confirmLabel = t(`reports.kinds.${kind}.remove`);
  } else if (suspends) {
    question = t("reports.suspend.title", { name });
    confirmLabel = t("reports.suspend.confirm");
    if (length === FOR_GOOD) confirmLabel = t("reports.suspend.confirmForGood");
    else if (days) confirmLabel = t("reports.suspend.confirmDays", { count: days });
  }

  const say = (result) => {
    if (removes) return t(result.contentRemoved ? `reports.kinds.${kind}.removed` : "reports.remove.goneBefore");
    if (!suspends) return t("reports.dismiss.done");
    return result.suspendedPermanently
      ? t("reports.suspend.doneForGood", { name })
      : t("reports.suspend.doneUntil", { name, date: formatDayTime(result.suspendedUntil) });
  };

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    setFailure(null);
    let result;
    try {
      result = await resolve.mutateAsync({ reportId: report.id, action, days });
    } catch (error) {
      const refusal = refusalOf(error, action);
      setFailure({ refusal, message: refusal ? t(`reports.refused.${refusal}`) : error.message });
      sending.current = false;
      return;
    }
    done.current = true;
    await onDone(result);
    const wasClosed = isReportOpen && !(result.resolvedReports > 0);
    toast.success(wasClosed && action === "Dismiss" ? t("reports.closedBefore") : say(result));
    onClose();
  };

  const close = () => {
    onClose();
    if (failure && isListStale(failure.refusal)) onStale();
  };

  const chooseLength = (next) => {
    setNow(Date.now());
    setLength(next);
  };

  /** The card's last part once its buttons may be gone, the list when the card is; else the button pressed. */
  const focusAfter = () => {
    const footer = document.getElementById(footerId(report));
    if (!footer) return document.getElementById(LIST_ID);
    return done.current ? footer : null;
  };

  // A novel and a list are named in the sentence, and a member in all of them.
  const about = ["Novel", "ReadingList", "User"].includes(target.type) ? "" : gist(target);
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      onConfirm={send}
      loading={resolve.isPending}
      destructive={removes || suspends}
      confirmDisabled={(suspends && !isLengthChosen) || (removesNovel && word.trim() !== t("reports.remove.word"))}
      returnFocusTo={focusAfter}
      title={question}
      confirmLabel={confirmLabel}
      message={
        <>
          {lines.map((line) => (
            <span key={line} className="mb-2 block">
              {line}
            </span>
          ))}
          <span className="block text-title-sm text-on-surface">{final}</span>
        </>
      }
    >
      {about && !suspends && (
        <p dir="auto" className="mt-4 line-clamp-3 rounded-input bg-surface-container-high p-3 text-body-md break-words text-on-surface">
          {about}
        </p>
      )}
      {suspends && (
        <SuspensionLength length={length} onLength={chooseLength} typed={typed} onTyped={setTyped} disabled={resolve.isPending} />
      )}
      {removesNovel && (
        <div className="mt-4">
          <TextField
            label={t("reports.remove.typeWord", { word: t("reports.remove.word") })}
            autoComplete="off"
            value={word}
            disabled={resolve.isPending}
            onChange={(event) => setWord(event.target.value)}
          />
        </div>
      )}
      {failure && (
        <p role="alert" className="mt-4 rounded-input bg-error-container p-3 text-body-md text-on-error-container">
          {failure.message}
        </p>
      )}
    </ConfirmDialog>
  );
};

export default ActionDialog;
