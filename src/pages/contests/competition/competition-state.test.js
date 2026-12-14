// Unit tests for the competition page's rules (Phase 6B): npm run test:unit (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/query-core";
import {
  STATUS,
  canJoinNow,
  competitionState,
  currentPhase,
  emptyEntries,
  heroFacts,
  isClosed,
  joinNote,
  entryRank,
  entryRules,
  flattenEntries,
  formatPrize,
  joinSheetView,
  joinState,
  myEntriesIn,
  prizePlaces,
  scheduleRows,
  winnersOf,
} from "./competition-state.js";
import { invalidateAfterJoin, joinedQueryKeys } from "../../../hooks/competition/competition-keys.js";

// The production competition, as GET /api/competition/im-special answers it (dates in UTC without the "Z").
const COMPETITION = {
  id: "f07b592f-0b2d-4ca2-a5ec-a29782065a04",
  name: "انا مميز",
  slug: "im-special",
  totalPrize: 100.0,
  prizeFirstPlace: 40.0,
  prizeSecondPlace: 35.0,
  prizeThirdPlace: 25.0,
  participationStartDate: "2025-12-25T14:45:38.138",
  participationEndDate: "2025-12-30T14:45:38.138",
  judgmentStartDate: "2026-01-20T14:45:38.138",
  judgmentEndDate: "2026-01-25T14:45:38.138",
  resultsDate: "2026-02-01T14:45:38.138",
  maxNovelAgeDays: 20,
  minChapters: 10,
  status: "Completed",
  isActive: true,
  canJoin: false,
  participantCount: 0,
  winners: [],
};
const at = (status, extra = {}) => ({ ...COMPETITION, status, ...extra });

test("the state is the status the API sends, never worked out from the dates", () => {
  assert.equal(competitionState(at(STATUS.upcoming)), "upcoming");
  assert.equal(competitionState(at(STATUS.participation, { canJoin: true })), "open");
  assert.equal(competitionState(at(STATUS.judging)), "judging");
  assert.equal(competitionState(at(STATUS.completed)), "ended");
  // Dates long past do not make an "Upcoming" competition anything else: the server decides (#42).
  assert.equal(competitionState(at(STATUS.upcoming, { participationEndDate: "2020-01-01T00:00:00" })), "upcoming");
  assert.equal(competitionState(at("Archived")), null);
  assert.equal(competitionState(null), null);
  assert.equal(competitionState(undefined), null);
});

test("joining is offered only when open and the API says canJoin", () => {
  assert.equal(joinState(at(STATUS.participation, { canJoin: true })), "join");
  assert.equal(canJoinNow(at(STATUS.participation, { canJoin: true })), true);
  // In its window but inactive: the API's canJoin is false, so no button, and the page says why.
  assert.equal(joinState(at(STATUS.participation, { canJoin: false, isActive: false })), "paused");
  assert.equal(canJoinNow(at(STATUS.participation, { canJoin: false })), false);
  assert.equal(joinState(at(STATUS.upcoming)), "soon");
  assert.equal(joinState(at(STATUS.judging)), "judging");
  assert.equal(joinState(at(STATUS.completed)), "ended");
  assert.equal(joinState(at("Archived")), null);
  // canJoin alone (a stale or odd answer) never opens a closed competition.
  for (const status of [STATUS.upcoming, STATUS.judging, STATUS.completed]) {
    assert.equal(canJoinNow(at(status, { canJoin: true })), false, status);
  }
  // Only a real true counts.
  assert.equal(canJoinNow(at(STATUS.participation, { canJoin: "true" })), false);
});

test("the schedule marks the phase that is happening now; none before it opens or once it has ended", () => {
  const marked = (status) => scheduleRows(at(status)).filter((row) => row.current).map((row) => row.key);
  assert.deepEqual(marked(STATUS.upcoming), []);
  assert.deepEqual(marked(STATUS.participation), ["participation"]);
  assert.deepEqual(marked(STATUS.judging), ["judging"]);
  // Ended: its results date is behind it, never «الآن».
  assert.deepEqual(marked(STATUS.completed), []);
  assert.equal(currentPhase(at(STATUS.judging)), "judging");
  assert.equal(currentPhase(at(STATUS.completed)), null);
  assert.deepEqual(
    scheduleRows(COMPETITION).map(({ key, start, end }) => [key, start, end]),
    [
      ["participation", "2025-12-25T14:45:38.138", "2025-12-30T14:45:38.138"],
      ["judging", "2026-01-20T14:45:38.138", "2026-01-25T14:45:38.138"],
      ["results", "2026-02-01T14:45:38.138", null],
    ]
  );
});

test("a schedule row without dates is left out; .NET's empty date is no date", () => {
  const rows = scheduleRows(at(STATUS.judging, { judgmentStartDate: "0001-01-01T00:00:00", judgmentEndDate: null }));
  assert.deepEqual(rows.map((row) => row.key), ["participation", "results"]);
  assert.deepEqual(scheduleRows(null), []);
});

test("prizes: the three places with an amount, written «$40» left to right", () => {
  assert.deepEqual(prizePlaces(COMPETITION), [
    { place: 1, amount: 40 },
    { place: 2, amount: 35 },
    { place: 3, amount: 25 },
  ]);
  assert.deepEqual(prizePlaces({ ...COMPETITION, prizeThirdPlace: 0 }).map((p) => p.place), [1, 2]);
  assert.deepEqual(prizePlaces(null), []);
  assert.equal(formatPrize(40), "⁦$40⁩");
  assert.equal(formatPrize(1250.0), "⁦$1,250⁩");
  assert.equal(formatPrize(undefined), "⁦$0⁩");
});

test("the entry rules are shown only when the competition sets them", () => {
  assert.deepEqual(entryRules(COMPETITION), { minChapters: 10, maxNovelAgeDays: 20 });
  assert.deepEqual(entryRules({ ...COMPETITION, maxNovelAgeDays: null, minChapters: 0 }), {
    minChapters: null,
    maxNovelAgeDays: null,
  });
});

test("her entries are the participations in this competition only", () => {
  const mine = [
    { competitionId: COMPETITION.id, novelId: "n1" },
    { competitionId: "other", novelId: "n2" },
  ];
  assert.deepEqual(myEntriesIn(mine, COMPETITION.id), [mine[0]]);
  assert.deepEqual(myEntriesIn(undefined, COMPETITION.id), []);
  assert.deepEqual(myEntriesIn(mine, undefined), []);
});

test("ranks: the server's currentRank once set, else the position in the list", () => {
  assert.equal(entryRank({ currentRank: 3 }, 0), 3);
  assert.equal(entryRank({ currentRank: 0 }, 4), 5);
  assert.equal(entryRank({}, 21), 22);
});

test("loaded pages make one list, each novel once", () => {
  const page = (...ids) => ({ items: ids.map((novelId) => ({ novelId })) });
  assert.deepEqual(
    flattenEntries([page("a", "b"), page("b", "c")]).map((entry) => entry.novelId),
    ["a", "b", "c"]
  );
  assert.deepEqual(flattenEntries(undefined), []);
  assert.deepEqual(flattenEntries([{ items: null }]), []);
});

test("winners show once the competition has ended, by place", () => {
  const winners = [{ rank: 2, novelId: "b" }, { rank: 1, novelId: "a" }];
  assert.deepEqual(winnersOf(at(STATUS.completed, { winners })).map((w) => w.novelId), ["a", "b"]);
  assert.deepEqual(winnersOf(at(STATUS.judging, { winners })), []);
  assert.deepEqual(winnersOf(at(STATUS.completed, { winners: null })), []);
});

test("the join sheet: loading, error, no eligible novel, all already in, or a choice", () => {
  assert.equal(joinSheetView({ isLoading: true }).view, "loading");
  assert.equal(joinSheetView({ error: new Error("x") }).view, "error");
  assert.equal(joinSheetView({ novels: [] }).view, "none");
  assert.equal(joinSheetView({ novels: [{ id: "a", isAlreadyParticipating: true }] }).view, "allJoined");
  const view = joinSheetView({
    novels: [
      { id: "a", isAlreadyParticipating: false },
      { id: "b", isAlreadyParticipating: true },
    ],
  });
  assert.equal(view.view, "choose");
  assert.deepEqual(view.eligible.map((n) => n.id), ["a"]);
  assert.deepEqual(view.participating.map((n) => n.id), ["b"]);
  // A refetch that fails keeps the list she was choosing from.
  assert.equal(joinSheetView({ novels: [{ id: "a" }], error: new Error("x") }).view, "choose");
});

test("a join refreshes only the competition's queries, by { queryKey } (never every query)", async () => {
  const client = new QueryClient();
  const keys = {
    eligible: ["eligible-novels", COMPETITION.id],
    otherEligible: ["eligible-novels", "another-competition"],
    detail: ["competition", "im-special"],
    top: ["competition-novels", COMPETITION.id, "top", 20],
    newest: ["competition-novels", COMPETITION.id, "newest", 20],
    otherEntries: ["competition-novels", "another-competition", "top", 20],
    mine: ["my-participations"],
    list: ["competitions", undefined],
    novel: ["novel", "some-slug"],
    rankings: ["rankings", "Trending", 22, 1],
    me: ["me"],
  };
  for (const key of Object.values(keys)) client.setQueryData(key, { ok: true });
  await invalidateAfterJoin(client, COMPETITION.id);
  const stale = Object.fromEntries(
    Object.entries(keys).map(([name, key]) => [name, client.getQueryState(key).isInvalidated])
  );
  assert.deepEqual(stale, {
    eligible: true,
    otherEligible: false,
    detail: true,
    top: true,
    newest: true,
    otherEntries: false,
    mine: true,
    list: true,
    novel: false,
    rankings: false,
    me: false,
  });
  assert.equal(joinedQueryKeys(COMPETITION.id).length, 5);
  client.clear();
});

test("the hero promises nothing a closed competition can't keep", () => {
  // Open or upcoming: the count, «لا مشاركين بعد» at 0 included, and the prize to win.
  assert.deepEqual(heroFacts(at(STATUS.participation, { participantCount: 0 })), { participants: 0, winUpTo: 100 });
  assert.deepEqual(heroFacts(at(STATUS.upcoming, { participantCount: 0 })), { participants: 0, winUpTo: 100 });
  assert.deepEqual(heroFacts(at(STATUS.participation, { participantCount: 26 })), { participants: 26, winUpTo: 100 });
  // Judging or ended: a real count only, no «اربح حتى» (production's: ended, nobody joined).
  assert.deepEqual(heroFacts(COMPETITION), { participants: null, winUpTo: null });
  assert.deepEqual(heroFacts(at(STATUS.judging, { participantCount: 26 })), { participants: 26, winUpTo: null });
  assert.deepEqual(heroFacts(at(STATUS.completed, { participantCount: 26 })), { participants: 26, winUpTo: null });
  // No prize, no «اربح حتى».
  assert.equal(heroFacts(at(STATUS.participation, { totalPrize: 0 })).winUpTo, null);
  assert.equal(isClosed(at(STATUS.judging)), true);
  assert.equal(isClosed(at(STATUS.participation)), false);
});

test("the line instead of the join button fits the state and the date", () => {
  const now = Date.parse("2026-01-27T00:00:00Z");
  assert.deepEqual(joinNote(at(STATUS.upcoming), now), { key: "soon", date: COMPETITION.participationStartDate });
  assert.deepEqual(joinNote(at(STATUS.upcoming, { participationStartDate: null }), now), { key: "soonNoDate", date: null });
  assert.deepEqual(joinNote(at(STATUS.participation, { canJoin: false, isActive: false }), now), { key: "paused", date: null });
  assert.equal(joinNote(at(STATUS.participation, { canJoin: true }), now), null);
  // Judging: the results on their day while it is ahead; «قريبًا» once it has passed, or without one.
  const judging = at(STATUS.judging, { participantCount: 26 });
  assert.deepEqual(joinNote(judging, now), { key: "judging", date: COMPETITION.resultsDate });
  assert.deepEqual(joinNote(judging, Date.parse("2026-02-01T14:45:38.138Z")), { key: "judgingSoon", date: null });
  assert.deepEqual(joinNote(judging, Date.parse("2026-12-14T00:00:00Z")), { key: "judgingSoon", date: null });
  assert.deepEqual(joinNote({ ...judging, resultsDate: "0001-01-01T00:00:00" }, now), { key: "judgingSoon", date: null });
  assert.deepEqual(joinNote(at(STATUS.judging, { participantCount: 0 }), now), { key: "judgingNoEntries", date: null });
  // Ended: with its winners, without entries (production), or simply ended.
  assert.deepEqual(joinNote(COMPETITION, now), { key: "endedNoEntries", date: null });
  assert.deepEqual(joinNote(at(STATUS.completed, { participantCount: 26 }), now), { key: "ended", date: null });
  assert.deepEqual(joinNote(at(STATUS.completed, { participantCount: 26, winners: [{ rank: 1 }] }), now), {
    key: "endedWinners",
    date: null,
  });
  assert.equal(joinNote(at("Archived"), now), null);
});

test("no entries: «لا مشاركات بعد» while it takes them, «لم يشارك أحد» once it is closed", () => {
  assert.equal(emptyEntries(at(STATUS.upcoming)), "notYet");
  assert.equal(emptyEntries(at(STATUS.participation)), "notYet");
  assert.equal(emptyEntries(at(STATUS.judging)), "none");
  assert.equal(emptyEntries(COMPETITION), "none");
});
