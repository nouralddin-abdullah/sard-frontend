import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, CircleCheck, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetEligibleNovels } from "../../hooks/competition/useGetEligibleNovels";
import { useJoinCompetition } from "../../hooks/competition/useJoinCompetition";
import { joinSheetView } from "../../pages/contests/competition/competition-state";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import { formatNumber } from "../../ui/format";
import Pill from "../../ui/Pill";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import NovelCover from "../../ui/novel/NovelCover";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { cx } from "../../utils/cx";

/** A novel she can join with: a radio row (the whole row is its label), its cover, title and published chapters. */
const NovelChoice = ({ novel, name, checked, onChange, disabled }) => {
  const { t } = useTranslation();
  const chapters = Number(novel.chapterCount) || 0;
  return (
    <label
      className={cx(
        "relative flex min-h-16 items-center gap-3 rounded-input px-3 py-2 state-layer",
        checked ? "bg-surface-container-high" : "",
        disabled ? "cursor-default" : "cursor-pointer"
      )}
    >
      <span className="relative inline-flex size-5 shrink-0 items-center justify-center">
        <input
          type="radio"
          name={name}
          value={novel.id}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          className="peer size-5 shrink-0 cursor-[inherit] appearance-none rounded-full border-2 border-outline-strong bg-transparent checked:border-on-surface disabled:border-on-surface/12"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute hidden size-2.5 rounded-full bg-on-surface peer-checked:block peer-disabled:bg-on-surface/38"
        />
      </span>
      <NovelCover src={novel.coverImageUrl} title={novel.title} alt="" sizes={COVER_SIZES.ranked} className="w-12 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-title-sm text-on-surface">{novel.title}</span>
        <span className="text-body-sm text-on-surface-variant">
          {t("contest.sheet.chapters", { count: chapters, formatted: formatNumber(chapters) })}
        </span>
      </span>
    </label>
  );
};

/** Her rows while the eligible novels load: the cover and two lines, as NovelChoice lays them out. */
const ChoicesSkeleton = () => {
  const { t } = useTranslation();
  return (
    <SkeletonRegion label={t("contest.sheet.loading")} className="flex flex-col gap-1 py-2">
      {[0, 1, 2].map((index) => (
        <span key={index} className="flex min-h-16 items-center gap-3 px-3 py-2">
          <Skeleton variant="avatar" className="size-5" />
          <Skeleton variant="cover" className="w-12 shrink-0" />
          <span className="flex flex-1 flex-col">
            <Skeleton variant="text" className="w-2/3 text-title-sm" />
            <Skeleton variant="text" className="w-1/3 text-body-sm" />
          </span>
        </span>
      ))}
    </SkeletonRegion>
  );
};

/**
 * «الانضمام للمسابقة» (docs/design/page-inventory.md §2: JoinCompetitionModal as a Sheet): a bottom sheet on phones, a
 * dialog from 768. Her novels that meet the competition's rules (GET .../my-eligible-novels) as radio rows, those
 * already in it listed apart, then «انضم للمسابقة» (POST .../join). A refusal shows the API's Arabic message in an alert
 * above the buttons («المشاركة في هذه المسابقة غير مفتوحة الآن»…); success says so in the sheet.
 *
 * Joining runs once per press: a synchronous ref guards it (two presses in one frame, before React re-renders the
 * button as busy, send one request), released when the request settles, whatever its outcome.
 */
const JoinCompetitionModal = ({ isOpen, onClose, competitionId, competitionName }) => {
  const { t } = useTranslation();
  const name = useId();
  const [selected, setSelected] = useState(null);
  const [joined, setJoined] = useState(false);
  const submitting = useRef(false);
  const novels = useGetEligibleNovels(competitionId, { enabled: Boolean(isOpen && competitionId) });
  const join = useJoinCompetition();
  const { view, eligible, participating } = joinSheetView({
    novels: novels.data,
    isLoading: novels.isPending,
    error: novels.error,
  });

  // Each opening starts fresh: no choice and no earlier success (state derived during render, React re-renders at once,
  // before painting); an earlier refusal is cleared as the sheet closes.
  const [openedFor, setOpenedFor] = useState(isOpen);
  if (isOpen !== openedFor) {
    setOpenedFor(isOpen);
    if (isOpen) {
      setSelected(null);
      setJoined(false);
    }
  }
  const { reset } = join;
  useEffect(() => {
    if (!isOpen) reset();
  }, [isOpen, reset]);

  const choice = eligible.some((novel) => novel.id === selected) ? selected : null;

  // The sheet opens on its title while her novels load; once they are there, the first one takes the focus (unless
  // she has moved it), as when a sheet opens on a form.
  const list = useRef(null);
  const choosingNow = isOpen && !joined && view === "choose";
  useEffect(() => {
    if (!choosingNow) return;
    const first = list.current?.querySelector('input[type="radio"]');
    const dialog = list.current?.closest("dialog");
    if (first && dialog && document.activeElement?.matches?.("h2[tabindex='-1']") && dialog.contains(document.activeElement)) {
      first.focus();
    }
  }, [choosingNow]);

  // After joining, focus goes to «إغلاق», which replaced the buttons she pressed (it would otherwise drop to the page).
  // A refusal leaves it on «انضم للمسابقة», which stays focusable while the request runs (keepFocus).
  const closeButton = useRef(null);
  useEffect(() => {
    if (joined) closeButton.current?.focus();
  }, [joined]);

  const submit = async () => {
    if (submitting.current || !choice) return;
    submitting.current = true;
    try {
      await join.mutateAsync({ competitionId, novelId: choice });
      setJoined(true);
    } catch {
      // The refusal is shown from join.error, above the buttons.
    } finally {
      submitting.current = false;
    }
  };

  const busy = join.isPending;
  const choosing = !joined && view === "choose";

  let body;
  if (joined) {
    body = (
      <EmptyState
        role="status"
        icon={CircleCheck}
        title={t("contest.sheet.joined")}
        description={t("contest.sheet.joinedMessage")}
      />
    );
  } else if (view === "loading") {
    body = <ChoicesSkeleton />;
  } else if (view === "error") {
    body = (
      <ErrorState
        error={novels.error}
        message={t("contest.sheet.loadFailed")}
        onRetry={() => novels.refetch()}
        retrying={novels.isFetching}
      />
    );
  } else if (view === "none") {
    body = <EmptyState icon={BookOpen} title={t("contest.sheet.none")} description={t("contest.sheet.noneMessage")} />;
  } else if (view === "allJoined") {
    body = (
      <EmptyState icon={Users} title={t("contest.sheet.allJoined")} description={t("contest.sheet.allJoinedMessage")} />
    );
  } else {
    body = (
      <div className="flex flex-col gap-4 pb-2">
        <fieldset ref={list} disabled={busy} className="min-w-0">
          <legend className="mb-2 text-body-md text-on-surface-variant">{t("contest.sheet.choose")}</legend>
          <div className="flex flex-col gap-1">
            {eligible.map((novel) => (
              <NovelChoice
                key={novel.id}
                novel={novel}
                name={name}
                checked={choice === novel.id}
                disabled={busy}
                onChange={() => {
                  setSelected(novel.id);
                  if (join.isError) join.reset();
                }}
              />
            ))}
          </div>
        </fieldset>
        {participating.length > 0 && (
          <section aria-labelledby={`${name}-in`} className="flex flex-col gap-1">
            <h3 id={`${name}-in`} className="text-body-md text-on-surface-variant">
              {t("contest.sheet.alreadyIn")}
            </h3>
            <ul className="flex flex-col gap-1">
              {participating.map((novel) => (
                <li key={novel.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
                  <NovelCover src={novel.coverImageUrl} title={novel.title} alt="" sizes={COVER_SIZES.ranked} className="w-10 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-body-md text-on-surface">{novel.title}</span>
                  <Pill icon={CircleCheck}>{t("contest.sheet.participating")}</Pill>
                </li>
              ))}
            </ul>
          </section>
        )}
        {join.isError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {join.error?.message}
          </p>
        )}
      </div>
    );
  }

  const footer = joined ? (
    <Button ref={closeButton} variant="primary" onClick={onClose}>
      {t("ui.close")}
    </Button>
  ) : choosing ? (
    <>
      <Button variant="text" onClick={onClose} disabled={busy}>
        {t("ui.cancel")}
      </Button>
      <Button variant="primary" onClick={submit} loading={busy} keepFocus disabled={!choice && !busy}>
        {t("contest.sheet.submit")}
      </Button>
    </>
  ) : null;

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title={t("contest.sheet.title")}
      describedBy={`${name}-competition`}
      dismissible={!busy}
      closeOnBackdrop={!busy && !choice}
      footer={footer}
    >
      <p id={`${name}-competition`} className="-mt-1 mb-3 text-body-md text-on-surface-variant">
        {competitionName}
      </p>
      {body}
      {choosing && !choice && !join.isError && (
        <p className="pb-2 text-body-sm text-on-surface-variant">{t("contest.sheet.chooseFirst")}</p>
      )}
    </Sheet>
  );
};

export default JoinCompetitionModal;
