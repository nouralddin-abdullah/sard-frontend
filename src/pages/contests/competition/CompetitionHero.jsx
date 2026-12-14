import { CalendarClock, ChevronDown, Hourglass, NotebookPen, CirclePause, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import { formatDate, formatNumber } from "../../../ui/format";
import Icon from "../../../ui/Icon";
import Pill from "../../../ui/Pill";
import CompetitionPoster from "./CompetitionPoster";
import { STATUS, formatPrize, heroFacts, joinNote, joinState } from "./competition-state";

/** The status as the server sets it, in a neutral pill; open for entries gets the accent dot (the one state to act on). */
export const CompetitionStatusPill = ({ status }) => {
  const { t } = useTranslation();
  if (!Object.values(STATUS).includes(status)) return null;
  return (
    <Pill className="h-7 px-3">
      {status === STATUS.participation && <span aria-hidden="true" className="size-2 rounded-full bg-accent" />}
      {t(`contest.status.${status}`)}
    </Pill>
  );
};

const NOTE_ICONS = {
  soon: CalendarClock,
  soonNoDate: CalendarClock,
  paused: CirclePause,
  judging: Hourglass,
  judgingSoon: Hourglass,
  judgingNoEntries: Hourglass,
  ended: Trophy,
  endedWinners: Trophy,
  endedNoEntries: Trophy,
};

/**
 * Why there is no join button, for every state but "join": an icon and one sentence that fits the state (joinNote):
 * when it opens, that it is being judged and when the results come (or «قريبًا» once that day has passed), that it
 * ended, with its results or with nobody in it. Never a promise the competition can't keep.
 */
const JoinNote = ({ competition }) => {
  const { t } = useTranslation();
  const note = joinNote(competition);
  if (!note) return null;
  return (
    <p className="flex items-start gap-2 text-body-lg text-on-surface">
      <Icon icon={NOTE_ICONS[note.key]} size={20} className="mt-0.5 text-on-surface-variant" />
      <span>{t(`contest.joinState.${note.key}`, { date: note.date ? formatDate(note.date) : "" })}</span>
    </p>
  );
};

/**
 * The top of the competition page: the poster, the status, the name (the page's one h1, as before), the owner's
 * tagline, how many have joined and the prize to win while it can still be won (heroFacts), then what she can do now:
 * «شارك الآن» while the competition takes entries (the API's canJoin), otherwise one line on why not and when
 * (JoinNote), and «المزيد من التفاصيل» down to the schedule and the rules.
 */
const CompetitionHero = ({ competition, tagline, onJoin }) => {
  const { t } = useTranslation();
  const state = joinState(competition);
  const facts = heroFacts(competition);
  return (
    <section aria-labelledby="competition-title" className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center lg:gap-12">
      <CompetitionPoster
        src={competition.imageUrl}
        alt={t("contest.poster", { name: competition.name })}
        priority
        className="w-32 md:w-48 lg:w-60"
      />
      <div className="flex min-w-0 flex-col items-start gap-3">
        <CompetitionStatusPill status={competition.status} />
        <h1 id="competition-title" className="break-words text-headline-lg text-on-surface lg:text-display-sm">
          {competition.name}
        </h1>
        {tagline && <p className="max-w-text text-body-lg text-on-surface-variant">{tagline}</p>}
        {(facts.participants !== null || facts.winUpTo !== null) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-label-lg text-on-surface">
            {facts.participants !== null && (
              <span>{t("contest.participants", { count: facts.participants, formatted: formatNumber(facts.participants) })}</span>
            )}
            {facts.winUpTo !== null && <span>{t("contest.winUpTo", { amount: formatPrize(facts.winUpTo) })}</span>}
          </p>
        )}
        <div className="mt-2 flex w-full flex-col items-start gap-3">
          {state === "join" ? (
            <Button icon={NotebookPen} onClick={onJoin} className="w-full sm:w-auto">
              {t("contest.join")}
            </Button>
          ) : (
            <JoinNote competition={competition} />
          )}
          <Button href="#details" variant="text" trailingIcon={ChevronDown} className="-ms-3">
            {t("contest.details")}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CompetitionHero;
