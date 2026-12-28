import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useFocusFirstInvalid } from "../../../components/auth/useFocusFirstInvalid";
import { useReadBadge, useSaveBadge } from "../../../hooks/badges/useAdminBadges";
import { useFrameRules } from "../../../hooks/frames/useAdminFrames";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import ChoiceChips from "../../../ui/ChoiceChips";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import FieldMessage from "../../../ui/FieldMessage";
import Select from "../../../ui/Select";
import Switch from "../../../ui/Switch";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import { formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import ConflictDialog from "./ConflictDialog";
import LevelFields from "./LevelFields";
import MomentField from "./MomentField";
import Notice from "./Notice";
import SignedOutAlert from "./SignedOutAlert";
import {
  GROUPS,
  LIMITS,
  MAX_LEVELS,
  badgeOf,
  changedParts,
  draftOf,
  emptyDraft,
  emptyLevel,
  givesMore,
  isKnownCounter,
  isSignedOut,
  isUnsure,
  needsEnd,
  problemsOf,
  refusalOf,
  viewHref,
} from "./badge-rules";
import { halfTyped, instantOf, partsProblem, stillHalf } from "./badge-times";
import { dropDraft, keepDraft, readDraft } from "./draft-store";
import { counterName, isolated, momentWords } from "./words";

const NO_COUNTER = "";
const NO_REFUSAL = { fields: {}, levels: [], message: null };

/** A part of the form under its heading: its fields on one card, or (`bare`) cards of its own. */
const Section = ({ title, hint, bare = false, children }) => {
  const id = useId();
  const Box = bare ? "section" : Card;
  return (
    <Box {...(bare ? {} : { as: "section" })} aria-labelledby={id} className={cx("flex flex-col", bare ? "gap-4 pt-2" : "gap-5")}>
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-title-md text-on-surface lg:text-title-lg">
          {title}
        </h2>
        {hint && <p className="text-body-md text-on-surface-variant">{hint}</p>}
      </div>
      {children}
    </Box>
  );
};

/**
 * A badge's form: a new one, or one that is there (`badge`). Every field says in plain words what it does; what is wrong is
 * under its field, by the server's own rules and then by the server's own words. What is typed is kept for this tab until
 * it is saved, a session that ended meanwhile included. A new badge is saved switched off, so that it can be looked at
 * before anybody has it.
 *
 * The server takes a badge whole, so nothing is saved over what somebody else did without a word: the badge is read again
 * first. Whether it is on is always the server's; anything else that has changed since the typing began (`base`) is hers to
 * decide (ConflictDialog). And a change that gives one that is on to more members asks first, since that can't be undone.
 */
const BadgeForm = ({ rules, badge = null, pathname, isSignedOut: isOut }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const read = useReadBadge();
  const save = useSaveBadge();
  // What a level can give. A server without frames (404) has none, and then nothing is said of them.
  const { data: frameRules, error: framesError } = useFrameRules();
  const areFramesUnread = Boolean(framesError) && framesError.status !== 404 && !frameRules;
  const isNew = badge === null;
  const ownKey = badge?.key ?? null;
  const groupLabel = useId();
  const form = useRef(null);
  const sending = useRef(false);

  // The badge the typing began from, and the form it began with: what is typed is only kept once it says something else.
  const [kept] = useState(() => readDraft(ownKey));
  const [base, setBase] = useState(kept?.base ?? badge);
  const [empty] = useState(() => emptyDraft(rules.badges));
  const first = useMemo(() => (base ? draftOf(base) : empty), [base, empty]);
  const [draft, setDraft] = useState(kept?.draft ?? first);
  const [isRestored, setIsRestored] = useState(Boolean(kept));
  const [attempt, setAttempt] = useState(0);
  const [refusal, setRefusal] = useState(NO_REFUSAL);
  const [uploads, setUploads] = useState(0);
  // The parts of its days that were half typed when she last pressed «حفظ», which a date field gives as empty.
  const [half, setHalf] = useState({});
  // Another set of fields: what is half typed in one goes with it alone.
  const [generation, setGeneration] = useState(0);
  // The questions keep their words while they close.
  const [asks, setAsks] = useState({ open: false, gives: "now", badge: null });
  const [conflict, setConflict] = useState({ open: false, badge: null, parts: [] });
  const saved = useRef(false);
  const isSaving = read.isPending || save.isPending;

  const isPristine = useMemo(() => JSON.stringify(draft) === JSON.stringify(first), [draft, first]);
  useEffect(() => {
    if (saved.current) return;
    if (isPristine) dropDraft(ownKey);
    else keepDraft(ownKey, base, draft);
  }, [draft, isPristine, ownKey, base]);

  const startFrom = (from) => {
    setBase(from);
    setDraft(from ? draftOf(from) : empty);
    setGeneration((last) => last + 1);
    setHalf({});
    setIsRestored(false);
    setAttempt(0);
    setRefusal(NO_REFUSAL);
  };
  // Nothing typed yet, and the badge has changed: the form is of the newer one.
  if (badge && base && isPristine && !isSaving && changedParts(base, badge).length > 0) startFrom(badge);

  const isTried = attempt > 0;
  const problems = problemsOf(draft, { isNew, isOn: badge?.isOn, half });
  useFocusFirstInvalid(form, attempt);

  const words = (problem) => {
    if (!problem) return undefined;
    const { name, before } = problem;
    return t(`admin.badges.problems.${name}`, before === undefined ? {} : { before: formatNumber(before) });
  };
  const said = (field) => (isTried ? words(problems?.[field]) : undefined) ?? refusal.fields[field];

  const change = (values) => {
    setDraft((last) => ({ ...last, ...values }));
    setRefusal(NO_REFUSAL);
  };
  const changeLevel = (index, values) => {
    setDraft((last) => ({ ...last, levels: last.levels.map((level, at) => (at === index ? { ...level, ...values } : level)) }));
    setRefusal(NO_REFUSAL);
  };
  const text = (name) => ({
    value: draft[name],
    onChange: (event) => change({ [name]: event.target.value }),
    error: said(name),
    disabled: isSaving,
    autoComplete: "off",
  });
  const moment = (name) => {
    const isEnd = name === "ends";
    const problem = isTried ? problems?.[name]?.name : null;
    const wrong = said(name);
    const at = partsProblem(draft[name], half[name]) ? null : instantOf(draft[name], isEnd, isEnd ? base?.endsAt : base?.startsAt);
    return {
      name,
      label: t(`admin.badges.form.${name}`),
      value: draft[name],
      reading: at && t(`admin.badges.state.${name}`, { date: momentWords(t, at, isEnd) }),
      said: wrong && { part: problem === "time" ? "time" : "day", words: wrong },
      disabled: isSaving,
      onChange: (value) => change({ [name]: value }),
      onLook: () => setHalf((last) => stillHalf(last, halfTyped(form.current))),
    };
  };

  const takeStored = (stored) => {
    startFrom(stored);
    setConflict((last) => ({ ...last, open: false }));
    toast.info(t("admin.badges.conflict.taken"));
  };

  /**
   * Saves what is typed over `over`, the badge as she last knew it; stops at whatever is hers to decide first. `agreed`:
   * what she has said yes to (givesMore). Called again with her answer, it looks at everything anew.
   */
  const send = async ({ over = base, agreed = null } = {}) => {
    if (sending.current) return;
    const nowHalf = halfTyped(form.current);
    setHalf(nowHalf);
    setRefusal(NO_REFUSAL);
    sending.current = true;
    const finish = (name) => {
      saved.current = true;
      dropDraft(ownKey);
      toast.success(t(isNew ? "admin.badges.form.created" : "admin.badges.form.saved", { name: isolated(name) }));
      navigate(pathname);
    };
    // Only a save can have been done though its answer never came: a reading that failed has changed nothing.
    let isSent = false;
    try {
      const now = isNew ? null : await read.mutateAsync(ownKey);
      const stored = now?.badge ?? null;
      if (stored) {
        const parts = changedParts(over, stored);
        if (parts.length > 0 && isPristine) {
          takeStored(stored);
          return;
        }
        // It is already as she typed it: her own save, whose answer never came.
        if (parts.length > 0 && problemsOf(draft, { isNew, half: nowHalf }) === null && changedParts(badgeOf(draft, stored), stored).length === 0) {
          finish(stored.name);
          return;
        }
        if (parts.length > 0) {
          setAsks((last) => ({ ...last, open: false }));
          setConflict({ open: true, badge: stored, parts });
          return;
        }
      }
      setConflict((last) => ({ ...last, open: false }));
      // Switched on since the page was read, it needs what one that is on does.
      if (problemsOf(draft, { isNew, isOn: stored?.isOn, half: nowHalf })) {
        setAsks((last) => ({ ...last, open: false }));
        setAttempt((last) => last + 1);
        return;
      }
      const whole = badgeOf(draft, stored);
      const isKept = (counter) => now.rules.readingIsKept || !now.rules.counters.some((one) => one.key === counter && one.fromReading);
      const gives = stored && now.rules.enabled ? givesMore(stored, whole, { isKept }) : null;
      if (gives && gives !== agreed) {
        setAsks({ open: true, gives, badge: whole });
        return;
      }
      isSent = true;
      await save.mutateAsync({ badge: whole, isNew });
      finish(whole.name);
    } catch (error) {
      setAsks((last) => ({ ...last, open: false }));
      setConflict((last) => ({ ...last, open: false }));
      if (isSignedOut(error)) setRefusal({ ...NO_REFUSAL, isSignedOut: true });
      else if (isSent && isUnsure(error)) setRefusal({ ...NO_REFUSAL, message: t("admin.badges.unsure") });
      else setRefusal(refusalOf(error));
      setAttempt((last) => last + 1);
    } finally {
      sending.current = false;
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (uploads > 0 || isSaving) return;
    const nowHalf = halfTyped(form.current);
    setHalf(nowHalf);
    setAttempt((last) => last + 1);
    if (!problemsOf(draft, { isNew, isOn: badge?.isOn, half: nowHalf })) send();
  };

  const keepMine = () => {
    setBase(conflict.badge);
    send({ over: conflict.badge });
  };

  const counter = rules.counters.find((one) => one.key === draft.counter);
  const counterWords = isKnownCounter(draft.counter) ? draft.counter : "none";
  const isJoinedBefore = needsEnd(draft.counter);
  const levelsRefusal = refusal.fields.levels;

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-5">
      {isRestored && (
        <Notice
          action={
            <Button variant="link" size="compact" onClick={() => startFrom(badge)}>
              {t("admin.badges.form.discard")}
            </Button>
          }
        >
          {t("admin.badges.form.restored")}
        </Notice>
      )}
      <Section title={t("admin.badges.form.about")} hint={isNew ? t("admin.badges.form.newHint") : undefined}>
        <TextField label={t("admin.badges.form.name")} helper={t("admin.badges.form.nameHint")} maxLength={LIMITS.name} showCount {...text("name")} />
        {isNew ? (
          <TextField
            label={t("admin.badges.form.key")}
            helper={t("admin.badges.form.keyHint")}
            maxLength={LIMITS.key}
            dir="ltr"
            autoCapitalize="none"
            spellCheck={false}
            {...text("key")}
          />
        ) : (
          <p className="text-body-sm text-on-surface-variant">{t("admin.badges.form.keyFixed", { key: isolated(badge.key) })}</p>
        )}
        <TextArea
          label={t("admin.badges.form.description")}
          helper={t("admin.badges.form.descriptionHint")}
          maxLength={LIMITS.description}
          showCount
          singleLine
          {...text("description")}
        />
        <div className="flex flex-col gap-2">
          <p id={groupLabel} className="text-title-sm text-on-surface">
            {t("admin.badges.groups.label")}
          </p>
          <ChoiceChips
            labelledBy={groupLabel}
            value={draft.group}
            onChange={(group) => change({ group })}
            options={GROUPS.map((value) => ({ value, label: t(`admin.badges.groups.${value}`) }))}
          />
          <p className="text-body-sm text-on-surface-variant">{t("admin.badges.groups.hint")}</p>
        </div>
        <TextField label={t("admin.badges.form.order")} helper={t("admin.badges.form.orderHint")} inputMode="numeric" {...text("order")} />
        <Switch
          label={t("admin.badges.form.hidden")}
          description={t("admin.badges.form.hiddenHint")}
          checked={draft.hidden}
          disabled={isSaving}
          onChange={(hidden) => change({ hidden })}
        />
      </Section>

      <Section title={t("admin.badges.form.counting")}>
        <Select
          label={t("admin.badges.form.counter")}
          value={draft.counter ?? NO_COUNTER}
          disabled={isSaving}
          onChange={(event) => change({ counter: event.target.value || null })}
          error={said("counter")}
          helper={
            <>
              {isKnownCounter(draft.counter) || draft.counter === null ? t(`admin.badges.counters.${counterWords}.about`) : null}
              {badge && draft.counter !== badge.counter ? ` ${t("admin.badges.form.counterChanged")}` : null}
            </>
          }
          options={[
            { value: NO_COUNTER, label: t("admin.badges.counters.none.name") },
            ...rules.counters.map(({ key }) => ({ value: key, label: counterName(t, key) })),
          ]}
        />
        {counter?.fromReading && !rules.readingIsKept && <Notice>{t("admin.badges.form.readingOff")}</Notice>}
        <div className="grid gap-4 md:grid-cols-2">
          <MomentField key={`starts-${generation}`} {...moment("starts")} helper={t("admin.badges.form.startsHint")} />
          <MomentField key={`ends-${generation}`} {...moment("ends")} helper={t(isJoinedBefore ? "admin.badges.form.endsJoined" : "admin.badges.form.endsHint")} />
        </div>
      </Section>

      <Section bare title={t("admin.badges.form.levels")} hint={t(draft.counter === null ? "admin.badges.form.levelsGiven" : "admin.badges.form.levelsHint")}>
        {levelsRefusal && <FieldMessage error={levelsRefusal} />}
        {draft.levels.map((_, index) => (
          <LevelFields
            key={index}
            draft={draft}
            index={index}
            stored={badge?.levels[index] ?? null}
            unit={badge?.unit}
            frames={frameRules?.frames ?? []}
            areFramesUnread={areFramesUnread}
            said={(field) => (isTried ? words(problems?.levels?.[index]?.[field]) : undefined)}
            refusal={refusal.levels[index]}
            disabled={isSaving}
            onChange={(values) => changeLevel(index, values)}
            onRemove={() => change({ levels: draft.levels.slice(0, -1) })}
            onBusy={(step) => setUploads((last) => last + step)}
          />
        ))}
        {draft.levels.length < MAX_LEVELS && (
          <Button
            variant="tonal"
            size="compact"
            icon={Plus}
            disabled={isSaving}
            onClick={() => change({ levels: [...draft.levels, emptyLevel()] })}
            className="self-start"
          >
            {t("admin.badges.form.addLevel")}
          </Button>
        )}
      </Section>

      {isTried && problems && <FormAlert>{t("admin.badges.form.wrong")}</FormAlert>}
      {refusal.message && <FormAlert>{refusal.message}</FormAlert>}
      {(isOut || refusal.isSignedOut) && <SignedOutAlert>{t("admin.badges.signedOut.form")}</SignedOutAlert>}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="text" href={pathname} onClick={() => dropDraft(ownKey)} className="order-last sm:order-none">
          {t("admin.badges.form.cancel")}
        </Button>
        <Button type="submit" loading={isSaving || uploads > 0} keepFocus>
          {t("admin.badges.form.save")}
        </Button>
      </div>

      <ConflictDialog
        name={conflict.badge?.name ?? draft.name}
        parts={conflict.parts}
        open={conflict.open}
        loading={isSaving}
        onClose={() => setConflict((last) => ({ ...last, open: false }))}
        onTakeStored={() => takeStored(conflict.badge)}
        onKeepMine={keepMine}
      />
      <ConfirmDialog
        open={asks.open}
        onClose={() => setAsks((last) => ({ ...last, open: false }))}
        onConfirm={() => send({ agreed: asks.gives })}
        loading={isSaving}
        title={t("admin.badges.saving.title", { name: isolated(draft.name.trim()) })}
        message={
          <>
            <span className="mb-2 block">
              {asks.gives === "start"
                ? t("admin.badges.saving.sooner", { when: momentWords(t, asks.badge.startsAt, false) })
                : t("admin.badges.saving.message")}
            </span>
            {asks.badge && needsEnd(asks.badge.counter) && Date.parse(asks.badge.endsAt) > Date.now() && (
              <span className="mb-2 block">{t("admin.badges.turnOn.joinedLater")}</span>
            )}
            <span className="block text-title-sm text-on-surface">{t("admin.badges.saving.final")}</span>
          </>
        }
        confirmLabel={t("admin.badges.saving.confirm")}
      />
    </form>
  );
};

/** The form with its heading: `badge` null for a new one. */
const BadgeFormView = ({ rules, badge, pathname, isSignedOut: isOut }) => {
  const { t } = useTranslation();
  return (
    <>
      <h1 className="text-headline-sm break-words text-on-surface lg:text-headline-md">
        {badge ? t("admin.badges.form.editTitle", { name: badge.name }) : t("admin.badges.form.newTitle")}
      </h1>
      <BadgeForm key={badge?.key ?? viewHref(pathname, { name: "new" })} rules={rules} badge={badge} pathname={pathname} isSignedOut={isOut} />
    </>
  );
};

export default BadgeFormView;
