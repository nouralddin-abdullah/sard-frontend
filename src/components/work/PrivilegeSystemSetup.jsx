import { useId, useState } from "react";
import { CircleCheck, EyeOff, Info, Lock, LockOpen, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useEnableEarlyAccess } from "../../hooks/work/useEnableEarlyAccess";
import { useUpdateEarlyAccess } from "../../hooks/work/useUpdateEarlyAccess";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import ConfirmDialog from "../../ui/ConfirmDialog";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import Icon from "../../ui/Icon";
import ProgressBar from "../../ui/ProgressBar";
import Select from "../../ui/Select";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import TextField from "../../ui/TextField";
import { errorMessage } from "../../ui/error-message";
import { formatDayTime, formatNumber } from "../../ui/format";
import { cx } from "../../utils/cx";
import FormAlert from "../auth/FormAlert";
import SaveBar from "../../pages/work/studio/SaveBar";
import useSingleFlight from "../../pages/work/studio/useSingleFlight";
import {
  EMPTY_DRAFT,
  costIssue,
  draftView,
  minPublished,
  previewStates,
  publishedSequence,
  settingsOf,
  toAsciiDigits,
} from "../../pages/work/studio/early-access.js";

const STATE_ICON = { locked: Lock, free: null, opensOnSave: LockOpen };

/** One line of «كيف يعمل»: a check and the rule. */
const Rule = ({ children }) => (
  <li className="flex items-start gap-2">
    <Icon icon={CircleCheck} size={16} className="mt-1 text-on-surface-variant" />
    <span>{children}</span>
  </li>
);

/** A fact of the settings once on («200 نقطة للاشتراك»), with its name for screen readers and on wide screens. */
const Fact = ({ label, children }) => (
  <div className="flex flex-col gap-1">
    <dt className="text-body-sm text-on-surface-variant">{label}</dt>
    <dd className="text-title-sm text-on-surface">{children}</dd>
  </div>
);

/**
 * «الوصول المبكر» of the work page (backend #94, #96; the app's early-access screen, restyled from the old «نظام
 * الامتيازات» with the same behaviour): readers subscribe once with points and read her newest chapters before
 * everyone else. Off, it says what it needs (11 published chapters: the first 10 stay free), then the price (100 to
 * 2000 whole points, the server's `rules`) and where the lock starts (as many of her newest chapters as may be locked,
 * at most 20), with the chapters it would lock, and «تفعيل الوصول المبكر», confirmed. On, it shows the price, how long a
 * chapter stays early, the chapters locked now, the subscribers and the next to open; the price can change, and the
 * lock's start can move forward only (the chapters before it open to everyone for good, confirmed). The rules are
 * listed beside. Refusals show the API's Arabic message. The form's draft lives in the page (`draft`, `onDraft`), so a
 * switch of tabs keeps it.
 */
const PrivilegeSystemSetup = ({ workId, hidden = false, chapters = [], chaptersQuery, privilegeQuery, draft = EMPTY_DRAFT, onDraft }) => {
  const { t } = useTranslation();
  const costId = useId();
  const enable = useEnableEarlyAccess();
  const update = useUpdateEarlyAccess();
  const [save, saving] = useSingleFlight();
  const [confirming, setConfirming] = useState(false);
  const [alert, setAlert] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  if (privilegeQuery.isPending || chaptersQuery.isPending) {
    return (
      <SkeletonRegion className="flex flex-col gap-4 pt-6">
        <Skeleton variant="text" className="w-40 text-title-lg" />
        <Skeleton className="h-28" />
        <Skeleton className="h-64" />
      </SkeletonRegion>
    );
  }
  const failed = privilegeQuery.isError ? privilegeQuery : chaptersQuery.isError ? chaptersQuery : null;
  if (failed) {
    return (
      <div className="pt-6">
        <ErrorRetryPanel
          error={failed.error}
          message={t("studio.earlyAccess.loadFailed")}
          onRetry={() => failed.refetch()}
          retrying={failed.isFetching}
        />
      </div>
    );
  }

  const settings = settingsOf(privilegeQuery.data);
  const { rules } = settings;
  const published = publishedSequence(chapters);
  const view = draftView(settings, published, draft);
  const issue = costIssue(view.cost, rules);
  const costError =
    (submitted || (draft.cost !== null && draft.cost.trim() !== "")) && issue
      ? issue === "required"
        ? t("studio.earlyAccess.costRequired")
        : issue === "whole"
          ? t("studio.earlyAccess.costWhole")
          : t("studio.earlyAccess.costRange", { min: formatNumber(rules.minCost), max: formatNumber(rules.maxCost) })
      : undefined;
  const states = previewStates(published, { enabled: settings.enabled, start: view.start });
  const opening = states.filter((state) => state === "opensOnSave").length;
  // The rows the start can be among, and the free chapter just before them.
  const firstShown = Math.max(1, (view.options[0] ?? published.length + 1) - 1);
  const preview = published.filter(({ sequence }) => sequence >= firstShown);
  const daysText = (days) => t("studio.earlyAccess.days", { count: days, formatted: formatNumber(days) });

  const setDraft = (patch) => {
    setAlert(null);
    onDraft({ ...draft, ...patch });
  };

  const ask = () => {
    setSubmitted(true);
    setAlert(null);
    if (issue) {
      document.getElementById(costId)?.focus();
      return;
    }
    if (view.mode === "update" && !view.dirty) return;
    // A price alone changes nothing readers have: it is saved at once. Turning on, or opening chapters, asks first.
    if (view.mode === "update" && !view.startChanged) {
      run();
      return;
    }
    setConfirming(true);
  };

  const run = () =>
    save(async () => {
      try {
        if (view.mode === "enable") {
          await enable.mutateAsync({ workId, ...view.changes });
          toast.success(t("studio.earlyAccess.enabled"));
        } else {
          await update.mutateAsync({ workId, ...view.changes });
          toast.success(t("studio.earlyAccess.saved"));
        }
        setConfirming(false);
        setSubmitted(false);
        onDraft(EMPTY_DRAFT);
      } catch (error) {
        setConfirming(false);
        setAlert(
          errorMessage(error) ?? (view.mode === "enable" ? t("studio.earlyAccess.enableFailed") : t("studio.earlyAccess.saveFailed"))
        );
      }
    });

  const howItWorks = (
    <Card as="aside" aria-labelledby={`${costId}-how`} className="flex flex-col gap-3">
      <h3 id={`${costId}-how`} className="text-title-sm text-on-surface">
        {t("studio.earlyAccess.howTitle")}
      </h3>
      <ul className="flex flex-col gap-2 text-body-md text-on-surface">
        <Rule>{t("studio.earlyAccess.howFree", { count: rules.freeChapters, formatted: formatNumber(rules.freeChapters) })}</Rule>
        <Rule>{t("studio.earlyAccess.howMaxLocked", { count: rules.maxLocked, formatted: formatNumber(rules.maxLocked) })}</Rule>
        <Rule>
          {settings.enabled && settings.subscribersOnly
            ? t("studio.earlyAccess.howSubscribersOnly")
            : t("studio.earlyAccess.howDays", { days: daysText(settings.enabled && settings.days ? settings.days : rules.defaultDays) })}
        </Rule>
        <Rule>{t("studio.earlyAccess.howPermanent")}</Rule>
        <Rule>{t("studio.earlyAccess.howCost", { min: formatNumber(rules.minCost), max: formatNumber(rules.maxCost) })}</Rule>
        <Rule>{t("studio.earlyAccess.howForward")}</Rule>
      </ul>
      <p className="text-body-md text-on-surface-variant">
        {t("studio.earlyAccess.appMore")}{" "}
        <Anchor href="/android" className="relative text-accent-text hit-target hover:underline">
          {t("studio.earlyAccess.appLink")}
        </Anchor>
        .
      </p>
    </Card>
  );

  let status;
  if (settings.enabled) {
    status = (
      <Card className="flex flex-col gap-4">
        <p className="flex items-center gap-2 text-title-sm text-on-surface">
          <Icon icon={Sparkles} size={20} />
          {t("studio.earlyAccess.onTitle")}
        </p>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Fact label={t("studio.earlyAccess.factCost")}>{t("studio.earlyAccess.points", { formatted: formatNumber(settings.cost) })}</Fact>
          <Fact label={t("studio.earlyAccess.factMode")}>
            {settings.subscribersOnly
              ? t("studio.earlyAccess.subscribersOnly")
              : t("studio.earlyAccess.daysPerChapter", { days: daysText(settings.days ?? rules.defaultDays) })}
          </Fact>
          <Fact label={t("studio.earlyAccess.factLocked")}>
            {t("studio.earlyAccess.lockedNow", { count: settings.lockedCount, formatted: formatNumber(settings.lockedCount) })}
          </Fact>
          {settings.subscribersCount !== null && (
            <Fact label={t("studio.earlyAccess.factSubscribers")}>
              {t("studio.earlyAccess.subscribers", { count: settings.subscribersCount, formatted: formatNumber(settings.subscribersCount) })}
            </Fact>
          )}
        </dl>
        {settings.nextUnlockAt && (
          <p className="text-body-sm text-on-surface-variant">
            {t("studio.earlyAccess.nextUnlock", { when: formatDayTime(settings.nextUnlockAt) })}
          </p>
        )}
        <div className="rounded-input bg-surface-container-high p-3">
          <p className="text-title-sm text-on-surface">{t("studio.earlyAccess.noteTitle")}</p>
          <p className="mt-1 text-body-md text-on-surface-variant">{t("studio.earlyAccess.noteText")}</p>
        </div>
      </Card>
    );
  } else if (!view.eligible) {
    const needed = minPublished(rules);
    const remaining = Math.max(0, needed - published.length);
    status = (
      <Card className="flex flex-col gap-3">
        <p className="text-title-sm text-on-surface">
          {t("studio.earlyAccess.notEligibleTitle", { count: needed, formatted: formatNumber(needed) })}
        </p>
        <p className="text-body-md text-on-surface-variant">
          {t("studio.earlyAccess.notEligibleMessage", {
            count: remaining,
            formatted: formatNumber(remaining),
            free: t("studio.earlyAccess.howFree", { count: rules.freeChapters, formatted: formatNumber(rules.freeChapters) }),
          })}
        </p>
        <ProgressBar
          value={Math.min(published.length, needed)}
          max={needed}
          label={t("studio.earlyAccess.progressLabel")}
          valueText={t("studio.earlyAccess.progress", { published: formatNumber(published.length), needed: formatNumber(needed) })}
        />
        <p className="text-body-sm text-on-surface-variant">
          <bdi>{t("studio.earlyAccess.progress", { published: formatNumber(published.length), needed: formatNumber(needed) })}</bdi>
        </p>
      </Card>
    );
  } else {
    // Off and possible: the form says it all, under the section's intro.
    status = null;
  }

  const canEdit = view.eligible;
  const form = canEdit && (
    <Card as="form" noValidate onSubmit={(event) => { event.preventDefault(); ask(); }} className="flex flex-col gap-5">
      <h3 className="text-title-sm text-on-surface">
        {settings.enabled ? t("studio.earlyAccess.changeTitle") : t("studio.earlyAccess.setupTitle")}
      </h3>
      <TextField
        id={costId}
        label={t("studio.earlyAccess.costLabel")}
        value={view.cost}
        onChange={(event) => setDraft({ cost: event.target.value })}
        inputMode="numeric"
        dir="ltr"
        error={costError}
        helper={
          settings.enabled && view.costChanged
            ? t("studio.earlyAccess.costChangedNote")
            : t("studio.earlyAccess.costHint", { min: formatNumber(rules.minCost), max: formatNumber(rules.maxCost) })
        }
        className="max-w-80"
      />

      {view.options.length > 0 ? (
        <>
          <Select
            label={t("studio.earlyAccess.startLabel")}
            value={String(view.start)}
            onChange={(event) => setDraft({ start: Number(event.target.value) })}
            helper={
              settings.enabled
                ? opening > 0
                  ? t("studio.earlyAccess.startOpens", { count: opening, formatted: formatNumber(opening) })
                  : t("studio.earlyAccess.startHintOn")
                : t("studio.earlyAccess.startHint", { count: view.locked, formatted: formatNumber(view.locked) })
            }
            options={view.options.map((sequence) => {
              const chapter = published[sequence - 1]?.chapter;
              return {
                value: String(sequence),
                label: t("studio.earlyAccess.startOption", {
                  position: formatNumber(sequence),
                  title: chapter?.title?.trim() || t("studio.chapters.untitled"),
                }),
              };
            })}
          />
          <div className="flex flex-col gap-2">
            <p className="text-label-md text-on-surface-variant">{t("studio.earlyAccess.previewTitle")}</p>
            <ol aria-label={t("studio.earlyAccess.previewTitle")} className="flex flex-col divide-y divide-outline-variant rounded-input bg-surface-container-high">
              {preview.map(({ chapter, sequence }) => {
                const state = states[sequence - 1];
                const isStart = sequence === view.start;
                return (
                  <li
                    key={chapter.id}
                    className="relative flex min-h-12 flex-col gap-1 px-4 py-2 sm:flex-row sm:items-center sm:gap-3"
                  >
                    {isStart && <span aria-hidden="true" className="absolute inset-y-0 start-0 w-0.75 bg-accent" />}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span dir="auto" className="line-clamp-2 text-body-md text-on-surface sm:line-clamp-1">
                        {chapter.title?.trim() || t("studio.chapters.untitled")}
                      </span>
                      {isStart && <span className="text-label-md text-accent-text">{t("studio.earlyAccess.startHere")}</span>}
                    </span>
                    <span
                      className={cx(
                        "inline-flex shrink-0 items-center gap-1 text-label-md",
                        state === "free" ? "text-on-surface-variant" : "text-on-surface"
                      )}
                    >
                      {STATE_ICON[state] && <Icon icon={STATE_ICON[state]} size={16} />}
                      {t(`studio.earlyAccess.state.${state}`)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      ) : (
        <p className="flex items-start gap-2 text-body-md text-on-surface-variant">
          <Icon icon={Info} size={20} className="mt-0.5" />
          {t("studio.earlyAccess.noneLocked")}
        </p>
      )}

      {alert && <FormAlert>{alert}</FormAlert>}

      <SaveBar sticky={false} note={settings.enabled && !view.dirty ? t("studio.earlyAccess.saveDisabledHint") : null}>
        <Button type="submit" loading={saving} disabled={settings.enabled && !view.dirty} className="w-full sm:w-auto">
          {settings.enabled ? t("studio.earlyAccess.save") : t("studio.earlyAccess.enable")}
        </Button>
        {draft !== EMPTY_DRAFT && view.dirty && (
          <Button
            variant="text"
            onClick={() => {
              setSubmitted(false);
              setAlert(null);
              onDraft(EMPTY_DRAFT);
            }}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            {t("studio.earlyAccess.discard")}
          </Button>
        )}
      </SaveBar>
    </Card>
  );

  const days = daysText(settings.enabled && settings.days ? settings.days : rules.defaultDays);

  return (
    <section aria-labelledby={`${costId}-title`} className="flex flex-col gap-4 pt-6">
      <div className="flex flex-col gap-1">
        <h2 id={`${costId}-title`} className="text-title-md text-on-surface lg:text-title-lg">
          {t("studio.earlyAccess.title")}
        </h2>
        <p className="text-body-md text-on-surface-variant">{t("studio.earlyAccess.intro")}</p>
      </div>
      {hidden && (
        <p className="flex items-start gap-2 rounded-input bg-surface-container p-3 text-body-md text-on-surface">
          <Icon icon={EyeOff} size={20} className="mt-0.5 text-on-surface-variant" />
          {t("studio.earlyAccess.hiddenNovel")}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {status}
          {form}
        </div>
        {howItWorks}
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={run}
        loading={saving}
        title={view.mode === "enable" ? t("studio.earlyAccess.enableTitle") : t("studio.earlyAccess.saveTitle")}
        message={
          view.mode === "enable"
            ? t("studio.earlyAccess.enableMessage", {
                count: view.locked,
                formatted: formatNumber(view.locked),
                days,
                cost: formatNumber(Number(toAsciiDigits(view.cost))),
              })
            : t("studio.earlyAccess.saveMessage", { count: opening, formatted: formatNumber(opening) })
        }
        confirmLabel={view.mode === "enable" ? t("studio.earlyAccess.enableConfirm") : t("studio.earlyAccess.saveConfirm")}
      />
    </section>
  );
};

export default PrivilegeSystemSetup;
