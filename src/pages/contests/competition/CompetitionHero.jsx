import { CalendarClock, ChevronDown, Hourglass, NotebookPen, CirclePause, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import { formatDate, formatNumber } from "../../../ui/format";
import Icon from "../../../ui/Icon";
import Pill from "../../../ui/Pill";
import CompetitionPoster from "./CompetitionPoster";
import { STATUS, formatPrize, joinState, winnersOf } from "./competition-state";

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

/** Why there is no join button, for every state but "join": an icon and one sentence, with the date that matters. */
const JoinNote = ({ competition, state }) => {
  const { t } = useTranslation();
  const opens = formatDate(competition.participationStartDate);
  const results = formatDate(competition.resultsDate);
  const notes = {
    soon: { icon: CalendarClock, text: opens ? t("contest.joinState.soon", { date: opens }) : t("contest.joinState.soonNoDate") },
    paused: { icon: CirclePause, text: t("contest.joinState.paused") },
    judging: {
      icon: Hourglass,
      text: results ? t("contest.joinState.judging", { date: results }) : t("contest.joinState.judgingNoDate"),
    },
    ended: {
      icon: Trophy,
      text: winnersOf(competition).length ? t("contest.joinState.ended") : t("contest.joinState.endedNoWinners"),
    },
  };
  const note = notes[state];
  if (!note) return null;
  return (
    <p className="flex items-start gap-2 text-body-lg text-on-surface">
      <Icon icon={note.icon} size={20} className="mt-0.5 text-on-surface-variant" />
      <span>{note.text}</span>
    </p>
  );
};

/**
 * The top of the competition page: the poster, the status, the name (the page's one h1, as before), the owner's
 * tagline, how many have joined and the top prize, then what she can do now: «شارك الآن» while the competition takes
 * entries (the API's canJoin), otherwise one line on why not and when (it opens on…, the results come on…, it ended),
 * and «المزيد من التفاصيل» down to the schedule and the rules.
 */
const CompetitionHero = ({ competition, tagline, onJoin }) => {
  const { t } = useTranslation();
  const state = joinState(competition);
  const participants = Number(competition.participantCount) || 0;
  const totalPrize = Number(competition.totalPrize) || 0;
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
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-label-lg text-on-surface">
          <span>{t("contest.participants", { count: participants, formatted: formatNumber(participants) })}</span>
          {totalPrize > 0 && <span>{t("contest.winUpTo", { amount: formatPrize(totalPrize) })}</span>}
        </p>
        <div className="mt-2 flex w-full flex-col items-start gap-3">
          {state === "join" ? (
            <Button icon={NotebookPen} onClick={onJoin} className="w-full sm:w-auto">
              {t("contest.join")}
            </Button>
          ) : (
            <JoinNote competition={competition} state={state} />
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
