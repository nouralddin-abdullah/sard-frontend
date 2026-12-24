// A small stand-in for the reports' API (GET and PATCH /api/admin/reports): made-up members and made-up words, and the
// server's own rules (what closes with what, what each kind allows), so that a test sees what an admin would.

const API = "https://api-sareed.runasp.net";
const PATH = "/api/admin/reports";

const ago = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
const id = (n) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

const member = (n, userName, displayName, extra = {}) => ({
  userId: id(9000 + n),
  userName,
  displayName,
  profilePhoto: null,
  isSuspended: false,
  suspendedUntil: null,
  suspendedPermanently: false,
  ...extra,
});
export const TESTER = { ...member(1, "tester", "مشرف تجريبي"), id: id(9001) };
const SAMI = member(2, "sami_test", "سامي التجريبي");
const LAYAN = member(3, "layan.test", "ليان التجريبية");
const RAMI = member(4, "rami_test", "Rami Test", { isSuspended: true, suspendedUntil: ago(-24 * 5) });
const HUDA = member(5, "huda_test", "هدى التجريبية");
const NOUR = member(6, "nour_test", "نور التجريبية");

export const LONG_ANSWER = [
  "ليه يونس ساب المفتاح تحت الباب ومقالش لأخته؟",
  "يونس كان عارف إن أخته هتفتح الباب لو عرفت مكان المفتاح، وهو وعد أبوه إن الأوضة تفضل مقفولة لحد ما يرجع.",
  "",
  "في الفصل الثالث لما رجع من الميناء لقى الشباك مكسور، وساعتها فهم إن حد تاني بيدور على الصندوق. لو كان قال لأخته كانت هتدخل الأوضة لوحدها بالليل، وهو شاف بعينه الخيط الأحمر المربوط على المقبض: نفس الخيط اللي كان في إيد الراجل الغريب.",
  "",
  "عشان كده ساب المفتاح في مكان تلاقيه بس لما تنضف قدام الباب، يعني الصبح والجيران صاحيين. وده باين من كلامه مع نفسه وهو نازل السلم: «النهار بيحرس أهله».",
  "",
  "والسبب التاني إنه كان زعلان منها. هي اللي حكت لخالهم على الرسالة، ومن يومها وهو بيخبي عنها الحاجات الصغيرة قبل الكبيرة. الكاتبة سابت ده من غير ما تقوله صريح، بس كل مرة يونس بيسكت فيها قدامها بتيجي بعدها جملة عن الرسالة.",
  "",
  "لسه مش معروف هل أخته لقت المفتاح ولا لأ، فمش هحرق عليك حاجة بعد المكان اللي وصلتله.",
].join("\n");

const FIND = [
  "عايزة رواية فيها بحر وسر قديم ومن غير قصة حب",
  "منارة بلا ضوء: حارس منارة بيلاقي رسايل عمرها أربعين سنة، والسر بيتكشف حتة حتة من غير أي خط رومانسي.",
  "دفتر الموج: أختين بيرجعوا لبيت جدهم على الشط، والدفتر اللي في السندرة بيغيّر كل اللي يعرفوه عن العيلة.",
  "ما قاله الملح: أقصر واحدة فيهم، والبحر فيها هو اللي بيحكي.",
].join("\n");

const COMMENT = "كفاية كلام فاضي، اللي بيقرا الكلام ده محتاج يراجع نفسه، وانتي بالذات يا صاحبة التعليق اللي فوق.";

const report = (n, hours, type, target, extra = {}) => ({
  id: id(n),
  reason: "Other",
  details: null,
  status: "Open",
  createdAt: ago(hours),
  reporter: HUDA,
  action: null,
  resolvedAt: null,
  resolvedById: null,
  target: {
    type,
    id: id(5000 + n),
    isDeleted: false,
    excerpt: "",
    currentExcerpt: target.excerpt ?? "",
    link: null,
    owner: null,
    ...target,
  },
  ...extra,
});

const comment = { id: id(5001), excerpt: COMMENT, link: "/novel/a1b2c-منارة-بلا-ضوء/chapter/c-1", owner: SAMI };

/** The reports of a run: one of every kind that matters here, then as many plain ones as `more`. */
export const reportsOf = ({ more = 0 } = {}) => [
  report(1, 73, "Comment", comment, { reason: "Harassment", details: "بيشتم القرّاء في كل فصل، ومش أول مرة." }),
  report(2, 70, "SardawiAnswer", { excerpt: LONG_ANSWER, link: "/novel/a1b2c-منارة-بلا-ضوء/chapter/c-1" }, {
    reason: "Spoiler",
    details: "قال حاجة عن أخته أنا لسه موصلتلهاش",
    reporter: LAYAN,
  }),
  report(3, 52, "Comment", comment, { reason: "HateSpeech", reporter: NOUR }),
  report(4, 49, "User", { excerpt: "رامي (@rami_test)", currentExcerpt: "Rami Test (@rami_test)", link: "/profile/rami_test", owner: RAMI }, {
    reason: "Spam",
    details: "بيبعت لينك قناته لكل اللي بيعلّق",
  }),
  report(5, 30, "SardawiFind", { excerpt: FIND }, { reason: "Other", details: "الرواية التانية فيها قصة حب أصلًا", reporter: NOUR }),
  report(6, 26, "Post", { excerpt: "حد يعرف موعد الفصل الجديد؟", isDeleted: true, currentExcerpt: null, owner: LAYAN }, { reason: "Spam" }),
  report(7, 20, "Review", { excerpt: "أسوأ حاجة قريتها، والكاتبة متعرفش تكتب.", currentExcerpt: "رواية ضعيفة، والنهاية متوقعة من أول فصل.", link: "/novel/d3e4f-دفتر-الموج", owner: SAMI }, {
    reason: "Harassment",
  }),
  report(8, 9, "Novel", { excerpt: "ما قاله الملح", link: "/novel/e5f6a-ما-قاله-الملح", owner: LAYAN }, { reason: "Violence", reporter: null }),
  ...Array.from({ length: more }, (_, index) =>
    report(100 + index, 8 - index / 10, "Comment", { excerpt: `تعليق تجريبي رقم ${index + 1}`, link: comment.link, owner: NOUR }, { reason: "Spam" })
  ),
];

const MEMBERS_ONLY = { status: 401 };
const ADMINS_ONLY = { status: 403 };

/**
 * Answers the reports' API on a page, in front of whatever else is mocked there. `state`: { reports, access: "admin",
 * "member" or "guest", refuse (an answer the next PATCH gets instead: { status, body }, or "abort") }; it keeps
 * `reads` (each GET's query) and `writes` (each PATCH: { id, body }).
 */
export const mockReports = async (page, { reports = reportsOf(), access = "admin" } = {}) => {
  const state = { reports: structuredClone(reports), access, refuse: null, failReads: 0, reads: [], writes: [] };
  const same = (a, b) => a.target.type === b.target.type && a.target.id === b.target.id;
  const openOn = (one) => state.reports.filter((other) => other.status === "Open" && same(other, one)).length;
  const json = (route, body, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  const list = (url) => {
    const status = url.searchParams.get("status") ?? "Open";
    const [number, size] = [Number(url.searchParams.get("pageNumber")), Number(url.searchParams.get("pageSize"))];
    const found = state.reports
      .filter((one) => status === "All" || one.status === status)
      .sort((a, b) => (status === "Open" ? 1 : -1) * a.createdAt.localeCompare(b.createdAt));
    return {
      items: found.slice((number - 1) * size, number * size).map((one) => ({ ...one, openReportsOnTarget: openOn(one) })),
      totalPages: Math.ceil(found.length / size),
      totalItemsCount: found.length,
      itemsFrom: (number - 1) * size + 1,
      itemsTo: Math.min(number * size, found.length),
    };
  };

  const act = (one, { action, suspensionDays }) => {
    const open = state.reports.filter((other) => other.status === "Open" && same(other, one));
    const answer = {
      reportId: one.id,
      action,
      resolvedReports: open.length,
      contentRemoved: false,
      suspendedUserId: null,
      suspendedUntil: null,
      suspendedPermanently: false,
    };
    if (action === "RemoveContent") {
      answer.contentRemoved = !one.target.isDeleted;
      for (const other of state.reports.filter((candidate) => same(candidate, one))) {
        Object.assign(other.target, { isDeleted: true, currentExcerpt: null, link: null });
      }
    }
    if (action === "SuspendUser") {
      answer.suspendedUserId = one.target.owner.userId;
      answer.suspendedPermanently = !suspensionDays;
      answer.suspendedUntil = suspensionDays ? ago(-24 * suspensionDays) : null;
      for (const other of state.reports.filter((candidate) => candidate.target.owner?.userId === answer.suspendedUserId)) {
        const { suspendedUntil, suspendedPermanently } = answer;
        Object.assign(other.target.owner, { isSuspended: true, suspendedUntil, suspendedPermanently });
      }
    }
    for (const other of open) {
      Object.assign(other, { status: action === "Dismiss" ? "Dismissed" : "Resolved", action, resolvedAt: ago(0), resolvedById: TESTER.id });
    }
    return answer;
  };

  await page.route((url) => url.origin === API && url.pathname.startsWith(PATH), (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (state.access === "guest") return route.fulfill(MEMBERS_ONLY);
    if (state.access === "member") return route.fulfill(ADMINS_ONLY);
    if (request.method() === "GET") {
      state.reads.push(url.search);
      if (state.failReads > 0) {
        state.failReads -= 1;
        return json(route, { code: "ServerError", message: "حدث خطأ غير متوقع" }, 500);
      }
      return json(route, list(url));
    }
    const write = { id: url.pathname.slice(PATH.length + 1), body: request.postDataJSON() };
    state.writes.push(write);
    const { refuse } = state;
    state.refuse = null;
    if (refuse === "abort") return route.abort("connectionreset");
    if (refuse) return json(route, refuse.body, refuse.status);
    const one = state.reports.find((candidate) => candidate.id === write.id);
    if (!one) return json(route, { code: "ReportNotFound", message: "البلاغ غير موجود" }, 404);
    return json(route, act(one, write.body));
  });
  return state;
};
