import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useReadBadge, useSaveBadge } from "../../../hooks/badges/useAdminBadges";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import { changedParts, needsEnd, viewHref } from "./badge-rules";
import { failureWords, isolated, momentWords } from "./words";

/** What switching a badge on does, a sentence each: who gets it, when, and what the admin may not have thought of. */
const turnOnWords = (t, badge, { allOff, readingOff }) => {
  const say = (name, values) => t(`admin.badges.turnOn.${name}`, values);
  const startsLater = Boolean(badge.startsAt) && Date.parse(badge.startsAt) > Date.now();
  const words = [];
  if (allOff) words.push(say("allOff"));
  else if (readingOff) words.push(say("reading"));
  if (startsLater) words.push(say("later", { when: momentWords(t, badge.startsAt, false) }));
  if (needsEnd(badge.counter)) {
    words.push(say("joined", { when: momentWords(t, badge.endsAt, true) }));
    if (Date.parse(badge.endsAt) > Date.now()) words.push(say("joinedLater"));
  } else if (!badge.counter) words.push(say("given"));
  else if (!allOff && !readingOff) words.push(say(startsLater ? "countedLater" : "counted"));
  return words;
};

/**
 * The question before a badge is switched on or off: what that does to whom, and what can't be undone. It is asked of the
 * badge as it is: when somebody has changed it since the list was read, the question is put again with what holds now. One
 * for who joined before a day can't be switched on without that day: the way to its form stands in the question's place.
 */
const SwitchDialog = ({ badge: asked, pathname, allOff, readingOff, open, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const read = useReadBadge();
  const save = useSaveBadge();
  const [badge, setBadge] = useState(asked);
  const [hasChanged, setHasChanged] = useState(false);
  const isOn = !asked.isOn;
  const what = isOn ? "turnOn" : "turnOff";
  const name = isolated(badge.name);
  const hasNoDay = isOn && needsEnd(badge.counter) && !badge.endsAt;
  const error = read.error ?? save.error;

  const confirm = async () => {
    setHasChanged(false);
    save.reset();
    try {
      const { badge: stored } = await read.mutateAsync(badge.key);
      if (stored && isOn && changedParts(badge, stored).length > 0) {
        setBadge(stored);
        setHasChanged(true);
        return;
      }
      // Gone, the server says so itself.
      if (stored?.isOn !== isOn) await save.mutateAsync({ badge: { ...(stored ?? badge), isOn }, isNew: false });
    } catch {
      return; // Said in the dialog, which stays open.
    }
    toast.success(t(`admin.badges.${what}.done`, { name }));
    onClose();
  };

  let words;
  if (hasNoDay) words = [t("admin.badges.turnOn.noDay")];
  else words = isOn ? turnOnWords(t, badge, { allOff, readingOff }) : [t("admin.badges.turnOff.message")];

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={hasNoDay ? () => navigate(viewHref(pathname, { name: "edit", key: badge.key })) : confirm}
      loading={read.isPending || save.isPending}
      title={t(`admin.badges.${what}.title`, { name })}
      message={
        <>
          {words.map((sentence) => (
            <span key={sentence} className="mb-2 block">
              {sentence}
            </span>
          ))}
          {!hasNoDay && <span className="block text-title-sm text-on-surface">{t(`admin.badges.${what}.final`)}</span>}
        </>
      }
      confirmLabel={t(hasNoDay ? "admin.badges.turnOn.setDay" : `admin.badges.${what}.confirm`)}
    >
      {error && <FormAlert className="mt-4">{failureWords(t, error, { isChange: !read.error })}</FormAlert>}
      {hasChanged && <FormAlert className="mt-4">{t("admin.badges.turnOn.changed")}</FormAlert>}
    </ConfirmDialog>
  );
};

export default SwitchDialog;
