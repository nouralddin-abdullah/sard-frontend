import { HOME_NOVELS } from "./home.js";
import { ME } from "./api.js";

// Phase 6B, the competition page (tests/visual/about-contests.spec.js): GET /api/competition/{idOrSlug}
// (CompetitionDetailDto), GET .../novels (a PagedResult of CompetitionParticipantDto), GET .../my-eligible-novels
// (EligibleNovelDto), GET my-participations (MyCompetitionParticipationDto), shaped as the backend's
// Application/Competitions/DTOs (Sareed-novels-backend, read-only). The one write, POST .../join, is answered here and
// recorded in state.writes, never sent: a refusal answers as JoinCompetitionCommandHandler does (403 with the code and
// its Arabic message). The visual harness refuses any other non-GET.

export const API = "https://api-sareed.runasp.net";

export const COMPETITION_ID = "f07b592f-0b2d-4ca2-a5ec-a29782065a04";

/** The production competition (GET /api/competition/im-special on 2026-12-14), dates in UTC without the "Z". */
const BASE = {
  id: COMPETITION_ID,
  name: "انا مميز",
  slug: "im-special",
  imageUrl: "https://images.test/competitions/im-special.webp",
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

const author = (novel) => ({
  id: novel.author.id,
  userName: novel.author.userName,
  displayName: novel.author.displayName,
  profilePhoto: novel.author.profilePhoto ?? null,
});

const ago = (days) => new Date(Date.now() - days * 864e5).toISOString().replace("Z", "");

/** 26 novels taking part (two pages of 20), most points first; the newest order is by joinedAt. */
export const ENTRIES = HOME_NOVELS.slice(0, 26).map((novel, index) => ({
  id: `c0000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  novelId: novel.id,
  novelTitle: index === 3 ? "رواية طويلة العنوان جدًا عن مدينة الأبراج السبعة وأسرار الحرّاس الذين لا ينامون أبدًا" : novel.title,
  novelSlug: novel.slug,
  novelCoverImageUrl: novel.coverImageUrl,
  genresList: novel.genresList ?? [],
  author: author(novel),
  joinedAt: ago((index * 7) % 26),
  competitionViews: 4200 - index * 150,
  totalPoints: 1850 - index * 70,
  currentRank: index + 1,
}));

const WINNERS = ENTRIES.slice(0, 3).map((entry, index) => ({
  id: `d0000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  rank: index + 1,
  novelId: entry.novelId,
  novelTitle: entry.novelTitle,
  novelSlug: entry.novelSlug,
  novelCoverImageUrl: entry.novelCoverImageUrl,
  author: entry.author,
  finalPoints: entry.totalPoints,
  finalViews: entry.competitionViews,
  prizeWon: [40, 35, 25][index],
  awardedAt: "2026-02-01T15:00:00",
}));

/**
 * The competition in each state the backend gives (README «Competitions: the status follows the schedule», #42):
 * upcoming, open (canJoin), open but inactive (canJoin false), judging (past its results date, before it, and with
 * nobody in it), ended without entries (production), and ended and finalized with winners.
 */
export const COMPETITIONS = {
  upcoming: { ...BASE, status: "Upcoming", canJoin: false, participantCount: 0 },
  open: { ...BASE, status: "Participation", canJoin: true, participantCount: ENTRIES.length },
  openEmpty: { ...BASE, status: "Participation", canJoin: true, participantCount: 0 },
  paused: { ...BASE, status: "Participation", isActive: false, canJoin: false, participantCount: ENTRIES.length },
  // Judging past its results date (the backend keeps it Judging until an admin finalizes it), and before it.
  judging: { ...BASE, status: "Judging", canJoin: false, participantCount: ENTRIES.length },
  judgingAhead: {
    ...BASE,
    status: "Judging",
    canJoin: false,
    participantCount: ENTRIES.length,
    resultsDate: new Date(Date.UTC(new Date().getUTCFullYear() + 1, 2, 15, 12)).toISOString().replace("Z", ""),
  },
  judgingEmpty: { ...BASE, status: "Judging", canJoin: false, participantCount: 0 },
  ended: { ...BASE },
  endedWinners: { ...BASE, participantCount: ENTRIES.length, winners: WINNERS },
};

/** Whether the state has entries (every state but upcoming, openEmpty, judgingEmpty and ended, as production's has none). */
const hasEntries = (key) => !["upcoming", "openEmpty", "judgingEmpty", "ended"].includes(key);

/** Her novels that meet the rules: two that can join, one already in. */
export const ELIGIBLE = [
  { id: "e1000000-0000-4000-8000-000000000001", title: "مدينة لا تنام", slug: "e1000-مدينة-لا-تنام", coverImageUrl: HOME_NOVELS[7].coverImageUrl, chapterCount: 12, createdAt: ago(5), isAlreadyParticipating: false },
  { id: "e1000000-0000-4000-8000-000000000002", title: "رسائل من الضفة الأخرى", slug: "e1000-رسائل", coverImageUrl: HOME_NOVELS[8].coverImageUrl, chapterCount: 23, createdAt: ago(9), isAlreadyParticipating: false },
  { id: "e1000000-0000-4000-8000-000000000003", title: "الحارس الأخير", slug: "e1000-الحارس-الأخير", coverImageUrl: HOME_NOVELS[9].coverImageUrl, chapterCount: 15, createdAt: ago(12), isAlreadyParticipating: true },
];

/** Her participation in this competition (the third eligible novel), and one in another competition. */
export const PARTICIPATIONS = [
  {
    competitionId: COMPETITION_ID,
    competitionName: BASE.name,
    competitionSlug: BASE.slug,
    competitionStatus: "Participation",
    novelId: ELIGIBLE[2].id,
    novelTitle: ELIGIBLE[2].title,
    novelSlug: ELIGIBLE[2].slug,
    novelCoverImageUrl: ELIGIBLE[2].coverImageUrl,
    joinedAt: ago(3),
    currentRank: 4,
    totalPoints: 1640,
    competitionViews: 3750,
  },
  {
    competitionId: "another-competition",
    competitionName: "مسابقة أخرى",
    competitionSlug: "other",
    competitionStatus: "Completed",
    novelId: ELIGIBLE[0].id,
    novelTitle: ELIGIBLE[0].title,
    novelSlug: ELIGIBLE[0].slug,
    novelCoverImageUrl: ELIGIBLE[0].coverImageUrl,
    joinedAt: ago(200),
    currentRank: 1,
    totalPoints: 900,
    competitionViews: 100,
  },
];

/** The refusals JoinCompetitionCommandHandler sends, by code (403, Arabic). */
export const REFUSALS = {
  CompetitionClosed: "المشاركة في هذه المسابقة غير مفتوحة الآن",
  NotEnoughPublishedChapters: "يلزم للمشاركة 10 فصول منشورة على الأقل (المنشور الآن: 4)",
  AlreadyParticipating: "هذه الرواية مشاركة في المسابقة بالفعل",
};

/**
 * What a run serves and what it saw. `competition`: a key of COMPETITIONS; `fail`: endpoint names answered 503
 * ("competition", "novels", "eligible", "nextNovels"); `refuse`: a code of REFUSALS for the join; `joinDelay`: ms before
 * the join answers; `notFound`: the competition is 404; `mine`: her participations (signed in).
 */
export const contestState = (overrides = {}) => ({
  competition: "ended",
  fail: new Set(),
  refuse: null,
  joinDelay: 0,
  notFound: false,
  eligible: ELIGIBLE.map((novel) => ({ ...novel })),
  mine: PARTICIPATIONS.map((entry) => ({ ...entry })),
  writes: [],
  requests: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Serves the competition endpoints from `state` (page.route over the visual harness); returns the state. */
export const contestApi = async (page, state = contestState()) => {
  await page.route(/^https:\/\/api-sareed\.runasp\.net\/api\/competition(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const competition = COMPETITIONS[state.competition];
    let m;
    if (method === "GET") state.requests.push(`${path}${url.search}`);

    if (method === "GET" && path === "/api/competition") {
      const { winners: _winners, ...summary } = competition;
      return json(route, [summary]);
    }
    if (method === "GET" && path === "/api/competition/my-participations") {
      if (!request.headers().authorization) return json(route, { code: "Unauthorized", message: "" }, 401);
      return json(route, state.mine);
    }
    if (method === "GET" && (m = path.match(/^\/api\/competition\/([0-9a-f-]{36})\/novels$/))) {
      const number = Math.max(1, Number(url.searchParams.get("pageNumber")) || 1);
      const size = Math.max(1, Number(url.searchParams.get("pageSize")) || 20);
      if (state.fail.has("novels") || (number > 1 && state.fail.has("nextNovels"))) return json(route, {}, 503);
      const all = hasEntries(state.competition) ? ENTRIES : [];
      const ordered = url.searchParams.get("sortBy") === "newest" ? [...all].sort((a, b) => (a.joinedAt < b.joinedAt ? 1 : -1)) : all;
      const items = ordered.slice((number - 1) * size, number * size);
      return json(route, {
        items,
        totalPages: Math.ceil(ordered.length / size),
        totalItemsCount: ordered.length,
        itemsFrom: (number - 1) * size + 1,
        itemsTo: (number - 1) * size + items.length,
      });
    }
    if (method === "GET" && (m = path.match(/^\/api\/competition\/([0-9a-f-]{36})\/my-eligible-novels$/))) {
      if (state.fail.has("eligible")) return json(route, {}, 503);
      return json(route, state.eligible);
    }
    if (method === "POST" && (m = path.match(/^\/api\/competition\/([0-9a-f-]{36})\/join$/))) {
      const body = request.postDataJSON();
      state.writes.push(`POST ${path} ${JSON.stringify(body)}`);
      if (state.joinDelay) await new Promise((resolve) => setTimeout(resolve, state.joinDelay));
      if (state.refuse) return json(route, { code: state.refuse, message: REFUSALS[state.refuse] }, 403);
      const novel = state.eligible.find((item) => item.id === body.novelId);
      state.eligible = state.eligible.map((item) => (item.id === body.novelId ? { ...item, isAlreadyParticipating: true } : item));
      return json(route, {
        id: "c9999999-0000-4000-8000-000000000001",
        novelId: novel.id,
        novelTitle: novel.title,
        novelSlug: novel.slug,
        novelCoverImageUrl: novel.coverImageUrl,
        genresList: [],
        author: { id: ME.id, userName: ME.userName, displayName: ME.displayName, profilePhoto: null },
        joinedAt: new Date().toISOString().replace("Z", ""),
        competitionViews: 0,
        totalPoints: 0,
        currentRank: 0,
      });
    }
    if (method === "GET" && (m = path.match(/^\/api\/competition\/([^/]+)$/))) {
      if (state.fail.has("competition")) return json(route, {}, 503);
      if (state.notFound || (m[1] !== BASE.slug && m[1] !== COMPETITION_ID)) {
        return json(route, { code: "CompetitionNotFound", message: "المسابقة غير موجودة" }, 404);
      }
      return json(route, competition);
    }
    return route.fallback();
  });
  return state;
};
