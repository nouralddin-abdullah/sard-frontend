import { formatNumber } from "../../../ui/format.js";

// What the competition page shows for each state, worked out from what the API answers and nothing else. The status is
// the one in effect now: the backend follows the schedule itself (README «Competitions: the status follows the
// schedule», #42; Domain/Competitions/CompetitionSchedule.cs), so the page never works it out from the dates. Plain
// data, so the unit tests read the same rules as the page (competition-state.test.js).

/** The four statuses the API sends, as written in Domain/Entities/Competition.cs (CompetitionStatus). */
export const STATUS = {
  upcoming: "Upcoming",
  participation: "Participation",
  judging: "Judging",
  completed: "Completed",
};

const STATES = {
  [STATUS.upcoming]: "upcoming",
  [STATUS.participation]: "open",
  [STATUS.judging]: "judging",
  [STATUS.completed]: "ended",
};

/** The page's state: "upcoming", "open", "judging" or "ended"; null for a status the site doesn't know (shows none). */
export const competitionState = (competition) => STATES[competition?.status] ?? null;

/**
 * What the join area offers:
 * - "join": open, and the API says a novel can join now (canJoin: an active competition in Participation): the button;
 * - "paused": in its participation window but not joinable (an inactive competition): why, no button;
 * - "soon": upcoming: when it opens;
 * - "judging": participation has ended and the entries are being judged: when the results come;
 * - "ended": finished;
 * - null: an unknown status, nothing is promised.
 */
export const joinState = (competition) => {
  const state = competitionState(competition);
  if (state === "open") return competition.canJoin === true ? "join" : "paused";
  if (state === "upcoming") return "soon";
  return state;
};

/** Whether the page offers to join (the hero's button, the entries' «كن أول مشارك!»). */
export const canJoinNow = (competition) => joinState(competition) === "join";

/**
 * The schedule row that is happening now: participation while open, judging while judged; none before it opens, and
 * none once it has ended (its results date is behind it, not "now").
 */
export const currentPhase = (competition) =>
  ({ open: "participation", judging: "judging" })[competitionState(competition)] ?? null;

/** Whether the competition no longer takes entries and is past them: being judged, or ended. */
export const isClosed = (competition) => ["judging", "ended"].includes(competitionState(competition));

/** How many novels joined (the API's participantCount; 0 when it is missing). */
const participants = (competition) => Math.max(0, Number(competition?.participantCount) || 0);

/** A date as a time in ms, or null (no date, .NET's empty date, or not a date). */
const timeOf = (value) => {
  if (!value || String(value).startsWith("0001-01-01")) return null;
  const text = String(value);
  const time = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(text) ? text : `${text}Z`);
  return Number.isFinite(time) ? time : null;
};

/**
 * What the hero says under the name, by state: the participant count (at 0 «لا مشاركين بعد» only while it can still
 * change: upcoming or open; once closed only a real count), and «اربح حتى» the total prize only while there is still a
 * prize to win (upcoming or open).
 */
export const heroFacts = (competition) => {
  const count = participants(competition);
  const closed = isClosed(competition);
  return {
    participants: closed && count === 0 ? null : count,
    winUpTo: !closed && Number(competition?.totalPrize) > 0 ? Number(competition.totalPrize) : null,
  };
};

/**
 * The line instead of the join button, as { key, date }: `key` names the sentence (contest.joinState.*), `date` the day
 * it mentions, if any. Upcoming: when it opens. Paused: not open now. Judging: nobody joined; or the results on their
 * day while that is ahead, «قريبًا» once it has passed (the backend keeps a competition in Judging past its results date
 * until an admin finalizes it) or when there is none. Ended: with its winners, without entries, or simply ended. Null
 * while it takes entries (the button) or for an unknown status.
 */
export const joinNote = (competition, now = Date.now()) => {
  const state = joinState(competition);
  if (state === "soon") {
    const opens = timeOf(competition.participationStartDate);
    return opens ? { key: "soon", date: competition.participationStartDate } : { key: "soonNoDate", date: null };
  }
  if (state === "paused") return { key: "paused", date: null };
  if (state === "judging") {
    if (participants(competition) === 0) return { key: "judgingNoEntries", date: null };
    const results = timeOf(competition.resultsDate);
    return results !== null && results > now ? { key: "judging", date: competition.resultsDate } : { key: "judgingSoon", date: null };
  }
  if (state === "ended") {
    if (Array.isArray(competition.winners) && competition.winners.length) return { key: "endedWinners", date: null };
    return participants(competition) === 0 ? { key: "endedNoEntries", date: null } : { key: "ended", date: null };
  }
  return null;
};

/**
 * What the entries say when there are none: "notYet" (upcoming or open: «لا مشاركات بعد», they will come) or "none"
 * (judging or ended: nobody joined, and nobody will).
 */
export const emptyEntries = (competition) => (isClosed(competition) ? "none" : "notYet");

/** A date the API sent, or null: .NET's empty date ("0001-01-01…") is no date. */
const dateOrNull = (value) => (value && !String(value).startsWith("0001-01-01") ? value : null);

/**
 * The schedule as rows: participation (start–end), judging (start–end), the results (a day). Each row has the dates the
 * API gave (a row with none is left out) and `current` for the one happening now.
 */
export const scheduleRows = (competition) => {
  if (!competition) return [];
  const phase = currentPhase(competition);
  return [
    { key: "participation", start: competition.participationStartDate, end: competition.participationEndDate },
    { key: "judging", start: competition.judgmentStartDate, end: competition.judgmentEndDate },
    { key: "results", start: competition.resultsDate, end: null },
  ]
    .map((row) => ({ ...row, start: dateOrNull(row.start), end: dateOrNull(row.end) }))
    .filter((row) => row.start || row.end)
    .map((row) => ({ ...row, current: row.key === phase }));
};

/** The three prizes with an amount, first place first ({ place: 1..3, amount }). */
export const prizePlaces = (competition) =>
  [competition?.prizeFirstPlace, competition?.prizeSecondPlace, competition?.prizeThirdPlace]
    .map((amount, index) => ({ place: index + 1, amount: Number(amount) || 0 }))
    .filter((prize) => prize.amount > 0);

/**
 * A prize as the site has always written it, «$40», kept left to right inside an Arabic sentence (without the isolate
 * the sign would jump to the other side of the number), as the app's formatPrize.
 */
export const formatPrize = (amount) => `⁦$${formatNumber(Number(amount) || 0)}⁩`;

/** The rules a novel must meet to join: { minChapters, maxNovelAgeDays }, each only when the competition sets it. */
export const entryRules = (competition) => {
  const minChapters = Number(competition?.minChapters) || 0;
  const maxNovelAgeDays = Number(competition?.maxNovelAgeDays) || 0;
  return { minChapters: minChapters > 0 ? minChapters : null, maxNovelAgeDays: maxNovelAgeDays > 0 ? maxNovelAgeDays : null };
};

/** Her participations in this competition (GET /api/competition/my-participations covers every competition). */
export const myEntriesIn = (participations, competitionId) =>
  Array.isArray(participations) && competitionId
    ? participations.filter((entry) => entry?.competitionId === competitionId)
    : [];

/** An entry's place in the «الأكثر نقاطاً» list: the server's currentRank once it has one (above 0), else its position. */
export const entryRank = (entry, index) => {
  const rank = Number(entry?.currentRank);
  return rank > 0 ? rank : index + 1;
};

/**
 * The entries of every page loaded so far, in order, each novel once: a novel that joins while she reads shifts the
 * pages, so the next page can repeat the last one's novel.
 */
export const flattenEntries = (pages) => {
  const seen = new Set();
  const entries = [];
  for (const page of pages ?? []) {
    for (const entry of page?.items ?? []) {
      const key = entry?.novelId ?? entry?.id;
      if (key == null || seen.has(key)) continue;
      seen.add(key);
      entries.push(entry);
    }
  }
  return entries;
};

/** The winners to show, by place, once the competition has ended (the API fills `winners` when it is finalized). */
export const winnersOf = (competition) =>
  competitionState(competition) === "ended" && Array.isArray(competition.winners)
    ? [...competition.winners].sort((a, b) => (Number(a?.rank) || 0) - (Number(b?.rank) || 0))
    : [];

/**
 * What the join sheet shows: "loading", "error", "none" (no novel meets the rules), "allJoined" (every eligible novel is
 * in already) or "choose", with the novels split into those that can join and those already in.
 */
export const joinSheetView = ({ novels, isLoading = false, error = null } = {}) => {
  const list = Array.isArray(novels) ? novels : [];
  const eligible = list.filter((novel) => !novel?.isAlreadyParticipating);
  const participating = list.filter((novel) => novel?.isAlreadyParticipating);
  let view = "choose";
  if (error && !list.length) view = "error";
  else if (isLoading && !list.length) view = "loading";
  else if (eligible.length === 0) view = participating.length ? "allJoined" : "none";
  return { view, eligible, participating };
};
