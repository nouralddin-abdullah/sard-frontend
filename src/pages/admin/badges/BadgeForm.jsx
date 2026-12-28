import { useEffect, useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import { useFocusFirstInvalid } from "../../../components/auth/useFocusFirstInvalid";
import { useSaveBadge } from "../../../hooks/badges/useAdminBadges";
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
import LevelFields from "./LevelFields";
import Notice from "./Notice";
import {
  GROUPS,
  LIMITS,
  MAX_LEVELS,
  badgeOf,
  draftOf,
  emptyDraft,
  emptyLevel,
  givesMore,
  isKnownCounter,
  isUnsure,
  needsEnd,
  problemsOf,
  refusalOf,
  viewHref,
} from "./badge-rules";
import { dropDraft, keepDraft, readDraft } from "./draft-store";
import { counterName, isolated } from "./words";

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
 * it is saved. A new badge is saved switched off, so that it can be looked at before anybody has it; a change that gives
 * one that is on to more members asks first, since that can't be undone.
 */
const BadgeForm = ({ rules, badge = null, pathname }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const save = useSaveBadge();
  const isNew = badge === null;
  const ownKey = badge?.key ?? null;
  const groupLabel = useId();
  const form = useRef(null);
  const sending = useRef(false);

  // What the form began with: it is only kept once it says something else.
  const [first] = useState(() => (isNew ? emptyDraft(rules.badges) : draftOf(badge)));
  const [draft, setDraft] = useState(() => readDraft(ownKey, badge) ?? first);
  const [isRestored, setIsRestored] = useState(draft !== first);
  const [attempt, setAttempt] = useState(0);
  const [refusal, setRefusal] = useState(NO_REFUSAL);
  const [uploads, setUploads] = useState(0);
  const [asks, setAsks] = useState(null);
  const saved = useRef(false);

  useEffect(() => {
    if (saved.current) return;
    if (JSON.stringify(draft) === JSON.stringify(first)) dropDraft(ownKey);
    else keepDraft(ownKey, badge, draft);
  }, [draft, first, ownKey, badge]);

  const isTried = attempt > 0;
  const problems = problemsOf(draft, { isNew, isOn: badge?.isOn });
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
    disabled: save.isPending,
    autoComplete: "off",
  });

  const send = async (whole) => {
    if (sending.current) return;
    sending.current = true;
    setRefusal(NO_REFUSAL);
    try {
      await save.mutateAsync({ badge: whole, isNew });
    } catch (error) {
      setAsks(null);
      setRefusal(isUnsure(error) ? { ...NO_REFUSAL, message: t("admin.badges.unsure") } : refusalOf(error));
      setAttempt((last) => last + 1);
      return;
    } finally {
      sending.current = false;
    }
    saved.current = true;
    dropDraft(ownKey);
    toast.success(t(isNew ? "admin.badges.form.created" : "admin.badges.form.saved", { name: isolated(whole.name) }));
    navigate(pathname);
  };

  const submit = (event) => {
    event.preventDefault();
    if (uploads > 0 || save.isPending) return;
    setAttempt((last) => last + 1);
    if (problems) return;
    const whole = badgeOf(draft, badge);
    if (badge && rules.enabled && givesMore(badge, whole)) setAsks(whole);
    else send(whole);
  };

  const discard = () => {
    setDraft(first);
    setIsRestored(false);
    setAttempt(0);
    setRefusal(NO_REFUSAL);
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
            <Button variant="link" size="compact" onClick={discard}>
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
          disabled={save.isPending}
          onChange={(hidden) => change({ hidden })}
        />
      </Section>

      <Section title={t("admin.badges.form.counting")}>
        <Select
          label={t("admin.badges.form.counter")}
          value={draft.counter ?? NO_COUNTER}
          disabled={save.isPending}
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
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField type="datetime-local" label={t("admin.badges.form.starts")} helper={t("admin.badges.form.startsHint")} {...text("starts")} />
          <TextField
            type="datetime-local"
            label={t("admin.badges.form.ends")}
            helper={t(isJoinedBefore ? "admin.badges.form.endsJoined" : "admin.badges.form.endsHint")}
            {...text("ends")}
          />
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
            said={(field) => (isTried ? words(problems?.levels?.[index]?.[field]) : undefined)}
            refusal={refusal.levels[index]}
            disabled={save.isPending}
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
            disabled={save.isPending}
            onClick={() => change({ levels: [...draft.levels, emptyLevel()] })}
            className="self-start"
          >
            {t("admin.badges.form.addLevel")}
          </Button>
        )}
      </Section>

      {isTried && problems && <FormAlert>{t("admin.badges.form.wrong")}</FormAlert>}
      {refusal.message && <FormAlert>{refusal.message}</FormAlert>}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="text" href={pathname} onClick={() => dropDraft(ownKey)} className="order-last sm:order-none">
          {t("admin.badges.form.cancel")}
        </Button>
        <Button type="submit" loading={save.isPending || uploads > 0} keepFocus>
          {t("admin.badges.form.save")}
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(asks)}
        onClose={() => setAsks(null)}
        onConfirm={() => send(asks)}
        loading={save.isPending}
        title={t("admin.badges.saving.title", { name: isolated(draft.name.trim()) })}
        message={
          <>
            <span className="mb-2 block">{t("admin.badges.saving.message")}</span>
            <span className="block text-title-sm text-on-surface">{t("admin.badges.saving.final")}</span>
          </>
        }
        confirmLabel={t("admin.badges.saving.confirm")}
      />
    </form>
  );
};

/** The form with its heading: `badge` null for a new one. */
const BadgeFormView = ({ rules, badge, pathname }) => {
  const { t } = useTranslation();
  return (
    <>
      <h1 className="text-headline-sm break-words text-on-surface lg:text-headline-md">
        {badge ? t("admin.badges.form.editTitle", { name: badge.name }) : t("admin.badges.form.newTitle")}
      </h1>
      <BadgeForm key={badge?.key ?? viewHref(pathname, { name: "new" })} rules={rules} badge={badge} pathname={pathname} />
    </>
  );
};

export default BadgeFormView;
