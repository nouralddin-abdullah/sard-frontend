/* global Buffer */
import { deflateSync } from "node:zlib";
import { HOME_NOVELS } from "./home.js";

// Phase 5A, the writer studio (tests/visual/studio.spec.js): her novels (GET /api/myworks), one novel
// (GET /api/myworks/{id}), its chapters (GET /api/myworks/{id}/chapters) and its early access
// (GET /api/novel/{id}/privilege), shaped as the backend answers them (Sareed-novels-backend, read-only: WorkController,
// ChapterController, PrivilegeController, MyWorksDTO/WorkDTO, ChaptersAuthorDTO, PrivilegeInfoDto, the README's #76,
// #77, #80, #94 and #96 sections). Every write is answered here and recorded in state.writes; nothing reaches the API.
// `refuse` names the refusals a test wants, `fail` the GETs that answer 503, `delay` holds the writes back (the double
// presses and the loading states), `gate` (a promise) holds them until the test lets them go, `slow` holds the GETs
// back.

export const API = "https://api-sareed.runasp.net";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const at = (ms) => new Date(Date.now() + ms).toISOString();
// The API's older dates come without the "Z" (UTC).
const atNoZ = (ms) => at(ms).replace("Z", "");

export const WORK_ID = "5a000000-0000-4000-8000-000000000001"; // early access on, 15 chapters
export const OFF_ID = "5a000000-0000-4000-8000-000000000002"; // early access off, 12 published
export const HIDDEN_ID = "5a000000-0000-4000-8000-000000000003"; // a hidden novel (isDraft), 3 chapters
export const EMPTY_ID = "5a000000-0000-4000-8000-000000000004"; // no chapters yet
export const NEW_ID = "5a000000-0000-4000-8000-0000000000aa"; // what creating answers
export const MISSING_ID = "5a000000-0000-4000-8000-0000000000ff"; // 404
export const NOT_MINE_ID = "5a000000-0000-4000-8000-0000000000fe"; // 403

export const GENRES = [
  { id: 1, name: "Romance", slug: "romance" },
  { id: 2, name: "Action", slug: "action" },
  { id: 3, name: "Fantasy", slug: "fantasy" },
  { id: 4, name: "Mystery", slug: "mystery" },
  { id: 5, name: "Horror", slug: "horror" },
  { id: 6, name: "Drama", slug: "drama" },
  { id: 7, name: "Comedy", slug: "comedy" },
  { id: 8, name: "Adventure", slug: "adventure" },
  { id: 9, name: "Historical", slug: "historical" },
  { id: 10, name: "Sci-Fi", slug: "sci-fi" },
];

export const MESSAGES = {
  titleLength: "يجب أن يكون عنوان الرواية من 4 إلى 40 حرفًا",
  invalidGenres: "أحد التصنيفات المختارة غير موجود",
  createFailed: "تعذّر إنشاء الرواية. حاول مرة أخرى.",
  coverTooSmall: "الصورة صغيرة جداً. يلزم أن يكون الغلاف 300×450 بكسل على الأقل.",
  invalidOrder: "يجب أن يضم ترتيب الفصول كل فصل من فصول الرواية مرة واحدة",
  deleteFailed: "تعذّر حذف الفصل. حاول مرة أخرى.",
  chapterNotFound: "الفصل غير موجود",
  invalidCost: "سعر الاشتراك يجب أن يكون عددًا صحيحًا من 100 إلى 2000 نقطة",
  cannotMoveBack: "لا يمكن إرجاع بداية الفصول المقفلة إلى الخلف.",
  notOwner: "هذا الإجراء متاح لكاتب الرواية فقط",
  novelNotFound: "الرواية غير موجودة",
  serverError: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.",
  // The novel's own actions (DraftWork, PublishWork, DeleteWork): what the API says when they fail.
  draftFailed: "تعذّر تحويل الرواية إلى مسودة. حاول مرة أخرى.",
  novelDeleteFailed: "تعذّر حذف الرواية. حاول مرة أخرى.",
};

const work = (id, overrides) => ({
  id,
  title: "ظل الأمير",
  slug: `${id.slice(0, 5)}-ظل-الأمير`,
  summary: "في مدينة تحكمها الأسرار، يعيش أمير في ظل أخيه الأكبر، حتى يكتشف رسالة قديمة تقلب كل ما يعرفه عن عائلته.",
  coverImageUrl: "https://images.test/covers/prince.webp",
  status: "Ongoing",
  lastUpdatedAt: atNoZ(-3 * DAY),
  createdAt: atNoZ(-90 * DAY),
  totalViews: 12840,
  totalAverageScore: 4.25,
  chapterCount: 13,
  wordsCount: 48210,
  isDraft: false,
  genresList: [
    { id: 3, name: "Fantasy", slug: "fantasy" },
    { id: 4, name: "Mystery", slug: "mystery" },
  ],
  ...overrides,
});

const TITLES = [
  "الفصل الأول: الرسالة",
  "الفصل الثاني: باب في الجدار",
  "الفصل الثالث: ليلة السوق",
  "الفصل الرابع: الحارس الأعمى",
  "الفصل الخامس: خريطة بلا أسماء",
  "الفصل السادس: صوت من البئر",
  "الفصل السابع: العهد",
  "الفصل الثامن: رماد",
  "الفصل التاسع: الطريق إلى الجبل",
  "الفصل العاشر: الأخ الأكبر",
  "الفصل الحادي عشر: الخيانة",
  "الفصل الثاني عشر: حين انطفأت المشاعل في الممر الشمالي",
  "الفصل الثالث عشر: التاج",
  "الفصل الرابع عشر (مسودة)",
  "الفصل الخامس عشر: الوعد",
];

/** A chapter in her list (ChaptersAuthorDTO). */
const chapter = (workId, n, overrides = {}) => ({
  id: `${workId.slice(0, 8)}-c000-4000-8000-${String(n).padStart(12, "0")}`,
  novelId: workId,
  title: TITLES[n - 1] ?? `الفصل ${n}`,
  status: "Published",
  paragraphsCount: 40,
  totalCommentsCount: n % 3 === 0 ? 0 : n * 2,
  viewsCount: 1500 - n * 60,
  createdAt: atNoZ(-(40 - n) * DAY),
  publishedAt: at(-(40 - n) * DAY + HOUR),
  isLocked: false,
  unlocksAt: null,
  isEarlyAccess: false,
  revision: 2,
  updatedAt: at(-(40 - n) * DAY + 2 * HOUR),
  wordsCount: 2400 + n * 37,
  publishAt: null,
  lockedAt: null,
  ...overrides,
});

const earlyAccessChapters = (workId) => [
  ...Array.from({ length: 11 }, (_, i) => chapter(workId, i + 1)),
  // Locked for non-subscribers: they open to everyone in 3 and 5 days.
  chapter(workId, 12, { isLocked: true, isEarlyAccess: true, unlocksAt: at(3 * DAY), lockedAt: at(-4 * DAY) }),
  chapter(workId, 13, { isLocked: true, isEarlyAccess: true, unlocksAt: at(5 * DAY), lockedAt: at(-2 * DAY), wordsCount: null }),
  // A draft never published, and a draft scheduled to publish itself.
  chapter(workId, 14, { status: "Draft", publishedAt: null, viewsCount: 0, totalCommentsCount: 0, createdAt: atNoZ(-1 * DAY) }),
  chapter(workId, 15, {
    status: "Draft",
    publishedAt: null,
    viewsCount: 0,
    totalCommentsCount: 0,
    createdAt: atNoZ(-2 * DAY),
    publishAt: at(4 * DAY + 5 * HOUR),
  }),
];

const RULES = { minCost: 100, maxCost: 2000, freeChapters: 10, maxLockedOnEnable: 20, minDays: 1, maxDays: 30, defaultDays: 7 };

/** 14 novels for a full studio (two pages of 12): one hidden, two completed, one with a long title. */
const manyWorks = () => [
  work(WORK_ID, {}),
  work(OFF_ID, { title: "مدينة الضباب", slug: "5a000-مدينة-الضباب", status: "Completed", chapterCount: 12, lastUpdatedAt: atNoZ(-5 * DAY), totalAverageScore: 3.5 }),
  work(HIDDEN_ID, {
    title: "أسرار القلعة",
    slug: "5a000-أسرار-القلعة",
    isDraft: true,
    chapterCount: 2,
    totalViews: 0,
    totalAverageScore: 0,
    wordsCount: 6100,
    lastUpdatedAt: atNoZ(-6 * DAY),
  }),
  work(EMPTY_ID, { title: "بداية جديدة", slug: "5a000-بداية-جديدة", chapterCount: 0, totalViews: 0, totalAverageScore: 0, wordsCount: 0, coverImageUrl: null, lastUpdatedAt: atNoZ(-7 * DAY) }),
  ...HOME_NOVELS.slice(0, 10).map((novel, index) =>
    work(`5a000000-0000-4000-8000-${String(100 + index).padStart(12, "0")}`, {
      title: index === 1 ? "رواية طويلة العنوان جدًا عن مدينة الأبراج السبعة وأسرار الحرّاس" : novel.title,
      slug: novel.slug,
      coverImageUrl: novel.coverImageUrl,
      status: index % 4 === 0 ? "Completed" : "Ongoing",
      chapterCount: 5 + index * 3,
      totalViews: 300 * (index + 1),
      lastUpdatedAt: atNoZ(-(8 + index * 9) * DAY),
      wordsCount: index === 3 ? null : 9000 + index * 1500,
    })
  ),
];

/** What a run serves and what it saw. */
export const studioState = (overrides = {}) => {
  const works = manyWorks();
  const state = {
    works,
    details: Object.fromEntries(works.map((item) => [item.id, { ...item }])),
    chapters: {
      [WORK_ID]: earlyAccessChapters(WORK_ID),
      [OFF_ID]: Array.from({ length: 12 }, (_, i) => chapter(OFF_ID, i + 1)),
      [HIDDEN_ID]: [
        chapter(HIDDEN_ID, 1),
        chapter(HIDDEN_ID, 2),
        chapter(HIDDEN_ID, 3, { status: "Draft", publishedAt: null, viewsCount: 0, totalCommentsCount: 0 }),
      ],
      [EMPTY_ID]: [],
    },
    privilege: {
      [WORK_ID]: {
        isEnabled: true,
        subscriptionCost: 200,
        earlyAccessDays: 7,
        subscribersOnly: false,
        lockedChaptersCount: 2,
        nextUnlockAt: at(3 * DAY),
        privilegeStartSequence: 12,
        totalPublishedChapters: 13,
        subscribersCount: 4,
        isSubscribed: false,
        subscribedAt: null,
        canCancel: false,
        rules: RULES,
      },
    },
    refuse: new Set(),
    fail: new Set(),
    delay: 0,
    gate: null,
    slow: 0,
    writes: [],
    ...overrides,
  };
  for (const item of state.works) state.chapters[item.id] ??= [];
  return state;
};

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/**
 * The fields of a multipart request: text fields as text, a file field as `file:<name>`. Read from the raw bytes (a
 * cover's JPEG isn't text), one byte per character, then each text field back from UTF-8 (the Arabic title).
 */
export const multipartFields = (request) => {
  const body = request.postDataBuffer()?.toString("latin1") ?? "";
  return Object.fromEntries(
    [...body.matchAll(/name="([^"]+)"(?:; filename="([^"]*)")?\r\n(?:[^\r]*\r\n)*?\r\n([^\r]*)/g)].map((m) => [
      m[1],
      m[2] !== undefined ? `file:${m[2]}` : Buffer.from(m[3], "latin1").toString("utf8"),
    ])
  );
};

const paged = (items, pageNumber, pageSize) => {
  const start = (pageNumber - 1) * pageSize;
  const page = items.slice(start, start + pageSize);
  return {
    items: page,
    totalPages: Math.ceil(items.length / pageSize),
    totalItemsCount: items.length,
    itemsFrom: start + 1,
    itemsTo: start + page.length,
  };
};

const validation = (route, errors) =>
  json(route, { title: "البيانات المرسلة غير صالحة.", status: 400, errors, code: "ValidationFailed", message: Object.values(errors)[0][0] }, 400);

/**
 * Early access read again after the chapters moved or one went, as the server recounts it (RecalculateSequencesForNovel
 * renumbers the published chapters; `privilegeStartSequence` is the first locked one's place, or the place after the
 * last published one when none is locked).
 */
const recount = (state, workId) => {
  const privilege = state.privilege[workId];
  if (!privilege?.isEnabled) return;
  const published = state.chapters[workId].filter((item) => item.status === "Published");
  const first = published.findIndex((item) => item.isLocked);
  privilege.privilegeStartSequence = first === -1 ? published.length + 1 : first + 1;
  privilege.lockedChaptersCount = published.filter((item) => item.isLocked).length;
  privilege.totalPublishedChapters = published.length;
};

/** Serves the studio's endpoints from `state` (page.route over the visual harness); returns the state. */
export const studioApi = async (page, state = studioState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const write = (label) => state.writes.push(label);
    const hold = () => state.gate ?? (state.delay ? new Promise((resolve) => setTimeout(resolve, state.delay)) : null);
    const slow = () => (state.slow ? new Promise((resolve) => setTimeout(resolve, state.slow)) : null);
    const refuse = (name) => state.refuse.has(name);
    let m;

    if (method === "GET" && path === "/api/genre") return json(route, GENRES);

    if (method === "GET" && path === "/api/myworks") {
      await slow();
      if (state.fail.has("works")) return json(route, {}, 503);
      const number = Number(url.searchParams.get("PageNumber")) || 1;
      const size = Number(url.searchParams.get("PageSize")) || 10;
      if (state.fail.has("worksPage2") && number > 1) return json(route, {}, 503);
      return json(route, paged(state.works, number, size));
    }

    if (method === "GET" && (m = path.match(/^\/api\/myworks\/([^/]+)$/))) {
      await slow();
      // A GUID in either case, as the server reads it; the answer carries the id in its own (lower) case.
      const id = m[1].toLowerCase();
      if (id === NOT_MINE_ID) return json(route, { code: "NotOwner", message: MESSAGES.notOwner }, 403);
      if (state.fail.has("work")) return json(route, {}, 503);
      const found = state.details[id];
      return found ? json(route, found) : json(route, { code: "NovelNotFound", message: MESSAGES.novelNotFound }, 404);
    }

    if (method === "GET" && (m = path.match(/^\/api\/myworks\/([^/]+)\/chapters$/))) {
      await slow();
      if (state.fail.has("chapters")) return json(route, {}, 503);
      return json(route, state.chapters[m[1]] ?? []);
    }

    if (method === "GET" && (m = path.match(/^\/api\/novel\/([^/]+)\/privilege$/))) {
      if (state.fail.has("privilege")) return json(route, {}, 503);
      return json(route, state.privilege[m[1]] ?? { isEnabled: false, rules: RULES });
    }

    if (method === "POST" && path === "/api/myworks") {
      const fields = multipartFields(request);
      write(`POST ${path} ${JSON.stringify(fields)}`);
      await hold();
      if (refuse("createTitle")) return validation(route, { Title: [MESSAGES.titleLength] });
      if (refuse("createCover")) {
        return json(route, { success: false, code: "cover_too_small", errorCode: "cover_too_small", message: MESSAGES.coverTooSmall }, 400);
      }
      if (refuse("create")) return json(route, { success: false, code: "OperationFailed", message: MESSAGES.createFailed }, 400);
      const created = work(NEW_ID, {
        title: fields.Title,
        slug: `5a000-${fields.Title.replace(/\s+/g, "-")}`,
        summary: fields.Summary,
        chapterCount: 0,
        totalViews: 0,
        totalAverageScore: 0,
        wordsCount: 0,
        lastUpdatedAt: atNoZ(0),
        genresList: Object.entries(fields)
          .filter(([key]) => key.startsWith("GenreIds"))
          .map(([, value]) => GENRES.find((genre) => genre.id === Number(value))),
      });
      state.works = [created, ...state.works];
      state.details[NEW_ID] = created;
      state.chapters[NEW_ID] = [];
      return json(route, { success: true, message: "أُنشئت الرواية", novelId: NEW_ID, isDraft: false });
    }

    if (method === "PATCH" && (m = path.match(/^\/api\/myworks\/novel-cover\/([^/]+)$/))) {
      write(`PATCH ${path} ${JSON.stringify(multipartFields(request))}`);
      await hold();
      if (refuse("cover")) return json(route, { success: false, code: "cover_too_small", errorCode: "cover_too_small", message: MESSAGES.coverTooSmall }, 400);
      state.details[m[1]] = { ...state.details[m[1]], coverImageUrl: "https://images.test/covers/new-cover.webp" };
      return json(route, { success: true, message: "تم تحديث الغلاف" });
    }

    if (method === "PATCH" && (m = path.match(/^\/api\/myworks\/([^/]+)$/))) {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      await hold();
      if (refuse("updateTitle")) return validation(route, { Title: [MESSAGES.titleLength] });
      if (refuse("update")) return json(route, { success: false, code: "InvalidGenres", message: MESSAGES.invalidGenres }, 400);
      // As the backend: a field left out stays as it is (UpdateNovelCommand maps only non-null members, #76).
      const id = m[1];
      const next = { ...state.details[id] };
      if (body.title !== undefined && body.title !== null) next.title = body.title;
      if (body.summary !== undefined && body.summary !== null) next.summary = body.summary;
      if (body.status !== undefined && body.status !== null) next.status = body.status;
      if (Array.isArray(body.genreIds)) next.genresList = body.genreIds.map((genreId) => GENRES.find((genre) => genre.id === genreId));
      state.details[id] = next;
      return json(route, { success: true, message: "تم تحديث الرواية" });
    }

    // Hiding and publishing the novel (no body; asking for the state it is in succeeds, as on the server).
    if (method === "PATCH" && (m = path.match(/^\/api\/myworks\/([^/]+)\/(draft|publish)$/))) {
      write(`PATCH ${path}`);
      await hold();
      if (m[1] === NOT_MINE_ID) return json(route, { code: "NotOwner", message: MESSAGES.notOwner }, 403);
      if (refuse(m[2])) return json(route, { success: false, code: "OperationFailed", message: MESSAGES.draftFailed }, 400);
      const isDraft = m[2] === "draft";
      if (state.details[m[1]]) state.details[m[1]] = { ...state.details[m[1]], isDraft };
      state.works = state.works.map((item) => (item.id === m[1] ? { ...item, isDraft } : item));
      return json(route, { success: true, message: isDraft ? "أصبحت الرواية مسودة، ولن تظهر للقرّاء" : "نُشرت الرواية" });
    }

    // Deleting the novel: gone from her list and its page (a GET then answers 404, as the server's query filter does).
    if (method === "DELETE" && (m = path.match(/^\/api\/myworks\/([^/]+)\/delete$/))) {
      write(`DELETE ${path}`);
      await hold();
      if (refuse("deleteWork")) return json(route, { success: false, code: "OperationFailed", message: MESSAGES.novelDeleteFailed }, 400);
      // A 404 that isn't the API's (a route or the host): no code, no JSON.
      if (refuse("deleteWorkNoRoute")) return route.fulfill({ status: 404, contentType: "text/html", body: "<h1>Not Found</h1>" });
      if (refuse("deleteWorkGone") || !state.details[m[1]]) {
        return json(route, { code: "NovelNotFound", message: MESSAGES.novelNotFound }, 404);
      }
      delete state.details[m[1]];
      state.works = state.works.filter((item) => item.id !== m[1]);
      return json(route, { success: true, message: "حُذفت الرواية" });
    }

    if (method === "PATCH" && (m = path.match(/^\/api\/myworks\/([^/]+)\/chapters$/))) {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body.orderedChapterIds)}`);
      await hold();
      if (refuse("reorder")) return json(route, { code: "InvalidChapterOrder", message: MESSAGES.invalidOrder }, 400);
      if (refuse("reorderServer")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      const byId = new Map(state.chapters[m[1]].map((item) => [item.id, item]));
      state.chapters[m[1]] = body.orderedChapterIds.map((id) => byId.get(id));
      recount(state, m[1]);
      return route.fulfill({ status: 200, body: "" });
    }

    if (method === "DELETE" && (m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      await hold();
      if (refuse("delete")) return json(route, { code: "OperationFailed", message: MESSAGES.deleteFailed }, 400);
      if (refuse("deleteGone")) return json(route, { code: "ChapterNotFound", message: MESSAGES.chapterNotFound }, 404);
      state.chapters[m[1]] = state.chapters[m[1]].filter((item) => item.id !== m[2]);
      recount(state, m[1]);
      return route.fulfill({ status: 204, body: "" });
    }

    if (method === "POST" && (m = path.match(/^\/api\/novel\/([^/]+)\/privilege\/enable$/))) {
      const body = request.postDataJSON();
      write(`POST ${path} ${JSON.stringify(body)}`);
      await hold();
      if (refuse("enable")) return json(route, { success: false, code: "InvalidSubscriptionCost", message: MESSAGES.invalidCost }, 400);
      const published = state.chapters[m[1]].filter((item) => item.status === "Published");
      published.forEach((item, index) => {
        if (index + 1 >= body.privilegeStartSequence) {
          Object.assign(item, { isLocked: true, isEarlyAccess: true, lockedAt: at(0), unlocksAt: at(7 * DAY) });
        }
      });
      state.privilege[m[1]] = {
        isEnabled: true,
        subscriptionCost: body.subscriptionCost,
        earlyAccessDays: 7,
        subscribersOnly: false,
        lockedChaptersCount: published.length - body.privilegeStartSequence + 1,
        nextUnlockAt: at(7 * DAY),
        privilegeStartSequence: body.privilegeStartSequence,
        totalPublishedChapters: published.length,
        subscribersCount: 0,
        isSubscribed: false,
        subscribedAt: null,
        canCancel: false,
        rules: RULES,
      };
      return json(route, { success: true, message: "تم تفعيل الوصول المبكر." });
    }

    if (method === "PATCH" && (m = path.match(/^\/api\/novel\/([^/]+)\/privilege$/))) {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      await hold();
      if (refuse("updatePrivilege")) return json(route, { success: false, code: "PrivilegeStartCannotMoveBack", message: MESSAGES.cannotMoveBack }, 400);
      const current = state.privilege[m[1]];
      if (body.newSubscriptionCost !== undefined) current.subscriptionCost = body.newSubscriptionCost;
      if (body.newPrivilegeStartSequence !== undefined) {
        const published = state.chapters[m[1]].filter((item) => item.status === "Published");
        published.forEach((item, index) => {
          if (index + 1 < body.newPrivilegeStartSequence && item.isLocked) {
            Object.assign(item, { isLocked: false, isEarlyAccess: false, lockedAt: null, unlocksAt: null });
          }
        });
        current.privilegeStartSequence = body.newPrivilegeStartSequence;
        current.lockedChaptersCount = published.filter((item) => item.isLocked).length;
      }
      return json(route, { success: true, message: "حُفظت إعدادات الوصول المبكر" });
    }

    return route.fallback();
  });
  return state;
};

// A real PNG the crop step can open: `width` × `height`, one colour (no dependency: zlib and a CRC table).
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buffer) => {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};
export const solidPng = (width, height, [r, g, b] = [40, 90, 160]) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) row.set([r, g, b], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};
