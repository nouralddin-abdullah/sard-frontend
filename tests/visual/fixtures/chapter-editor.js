import { HIDDEN_ID, WORK_ID, solidPng } from "./studio.js";

// Phase 5B, the chapter editor (tests/visual/chapter-editor.spec.js): the author's chapter
// (GET /api/myworks/{workId}/chapters/{chapterId}) and every write the editor makes, shaped as the backend answers them
// (Sareed-novels-backend, read-only: ChapterController, WorkController, ChapterSingleAuthorDTO, UpdateChapterRequest,
// the README's #74, #75, #77, #86 and #88 sections). Use it over studioApi (fixtures/studio.js), which serves the novel,
// its list and its early access: this handler answers first and falls back to it. Nothing reaches the API: every write
// is answered here and recorded in state.writes as { method, path, dryRun, body }.
//
// `refuse` names the refusals a test wants (see REFUSALS), `delay` holds the writes back (the double presses and the
// loading states), `dryRun` is what a dry run answers (what a save would delete), `slow` holds the chapter's GET back.

export const API = "https://api-sareed.runasp.net";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const at = (ms) => new Date(Date.now() + ms).toISOString();

// The chapters of fixtures/studio.js (chapter(workId, n)): the same ids, so the work page's list and the editor agree.
const chapterId = (workId, n) => `${workId.slice(0, 8)}-c000-4000-8000-${String(n).padStart(12, "0")}`;
export const PUBLISHED_ID = chapterId(WORK_ID, 1);
export const DRAFT_ID = chapterId(WORK_ID, 14);
export const SCHEDULED_ID = chapterId(WORK_ID, 15);
export const LONG_ID = chapterId(WORK_ID, 2);
export const HIDDEN_DRAFT_ID = chapterId(HIDDEN_ID, 3);
export const MISSING_CHAPTER_ID = `${WORK_ID.slice(0, 8)}-c000-4000-8000-0000000000ff`;
export const CREATED_ID = `${WORK_ID.slice(0, 8)}-c000-4000-8000-0000000000aa`;

export const MAP_URL = "https://images.test/chapter-images/5a000000/map.webp";
export const UPLOADED_URL = "https://images.test/chapter-images/5a000000/uploaded.webp";

/** The API's Arabic messages for the refusals the editor meets. */
export const MESSAGES = {
  conflict: "حُفظ هذا الفصل من مكان آخر بعد أن فتحته. حمّل آخر نسخة منه قبل أن تحفظ.",
  textTooLong: "يجب ألا يتجاوز نص الفصل 100000 حرف",
  server: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.",
  publishAtInPast: "موعد النشر يجب أن يكون في المستقبل",
  scheduleRequiresDraft: "نُشر هذا الفصل بالفعل",
  chapterNotFound: "الفصل غير موجود",
  pictureFormat: "يجب أن تكون الصورة بصيغة JPEG أو PNG أو WebP.",
  notOwner: "هذا الإجراء متاح لكاتب الرواية فقط",
};

/** Every paragraph kind of chapter format v1, as the API serves them (#74): marks, line breaks, pictures, breaks. */
const EVERY_KIND = [
  { contentType: "text", content: "كان <strong>الليل</strong> طويلاً، و<em>الريح</em> تعوي خلف <u>الأبواب</u> المغلقة.", commentsCount: 2 },
  { contentType: "text", content: "قال الحارس: «لن يمرّ أحد الليلة»<br>ثم أغلق الباب <s>بالقفل القديم</s> بالسلسلة.", commentsCount: 0 },
  { contentType: "center", content: "يا ليلُ الصبُّ متى غدُهُ<br>أقيامُ الساعةِ موعدُهُ", commentsCount: 1 },
  { contentType: "quote", content: "عزيزي أحمد،", commentsCount: 0 },
  { contentType: "quote", content: "لا تنتظرني عند البئر. سأعود حين <em>ينطفئ</em> آخر مشعل في الممر الشمالي.", commentsCount: 0 },
  { contentType: "break", content: "* * *", commentsCount: 0 },
  { contentType: "image", content: MAP_URL, caption: "خريطة المدينة القديمة", commentsCount: 0 },
  { contentType: "text", content: "في الصباح، وجد الأمير الرسالة تحت وسادته، مطوية كما يطوي الجنود أوامرهم.", commentsCount: 3 },
];

const paragraphs = (list) => list.map((paragraph, index) => ({ id: `p${index}`, orderIndex: index, caption: null, ...paragraph }));

// A long chapter near the 100,000 limit: 260 paragraphs of 358 visible characters (93,080).
const LONG_PARAGRAPH =
  "مشى الأمير في الممر الطويل، يعدّ المشاعل واحدًا بعد آخر، ويسمع صدى خطواته يعود إليه من الحجارة الباردة كأن أحدًا يمشي خلفه. " +
  "توقف عند الباب الحديدي، ومرّر أصابعه على النقوش التي حفظها منذ الطفولة، ثم تذكّر صوت أخيه وهو يقرأ له الحكايات في ليالي الشتاء. " +
  "لم يكن الخوف ما أوقفه، بل اليقين بأن ما خلف هذا الباب سيغيّر كل شيء: اسمه، وبيته، والطريق الذي ظنّه طريقه.";

/** The author's chapter (ChapterSingleAuthorDTO). */
const detail = (id, workId, overrides) => ({
  id,
  novelId: workId,
  title: "الفصل الأول: الرسالة",
  slug: "al-fasl",
  status: "Published",
  chapterIndex: 1,
  createdAt: at(-30 * DAY),
  publishedAt: at(-30 * DAY + HOUR),
  revision: 7,
  updatedAt: at(-2 * DAY),
  publishAt: null,
  wordsCount: 120,
  isLocked: false,
  unlocksAt: null,
  lockedAt: null,
  paragraphs: paragraphs(EVERY_KIND),
  ...overrides,
});

/** What a run serves and what it saw. */
export const editorState = (overrides = {}) => ({
  chapters: {
    [PUBLISHED_ID]: detail(PUBLISHED_ID, WORK_ID, {}),
    [DRAFT_ID]: detail(DRAFT_ID, WORK_ID, {
      title: "الفصل الرابع عشر (مسودة)",
      status: "Draft",
      publishedAt: null,
      revision: 3,
      paragraphs: paragraphs([
        { contentType: "text", content: "مسودة لم تُنشر بعد: بداية الفصل الرابع عشر.", commentsCount: 0 },
        { contentType: "text", content: "سطر ثانٍ في المسودة.", commentsCount: 0 },
      ]),
    }),
    [SCHEDULED_ID]: detail(SCHEDULED_ID, WORK_ID, {
      title: "الفصل الخامس عشر: الوعد",
      status: "Draft",
      publishedAt: null,
      revision: 2,
      publishAt: at(4 * DAY + 5 * HOUR),
      paragraphs: paragraphs([{ contentType: "text", content: "فصل مجدول ينشر نفسه في موعده.", commentsCount: 0 }]),
    }),
    [LONG_ID]: detail(LONG_ID, WORK_ID, {
      title: "الفصل الثاني: باب في الجدار",
      revision: 4,
      paragraphs: paragraphs(Array.from({ length: 260 }, () => ({ contentType: "text", content: LONG_PARAGRAPH, commentsCount: 0 }))),
    }),
    [HIDDEN_DRAFT_ID]: detail(HIDDEN_DRAFT_ID, HIDDEN_ID, {
      title: "الفصل الثالث",
      status: "Draft",
      publishedAt: null,
      revision: 1,
      paragraphs: paragraphs([{ contentType: "text", content: "فصل في رواية مخفية.", commentsCount: 0 }]),
    }),
  },
  refuse: new Set(),
  delay: 0,
  slow: 0,
  dryRun: null,
  writes: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const PICTURE = solidPng(640, 400, [214, 196, 160]);

/**
 * The refusals `state.refuse` can name, each once per name: "conflict" (409 ChapterChanged), "textTooLong" (400
 * ValidationFailed), "server" (500), "gone" (404 ChapterNotFound on a save), "publishAtInPast", "scheduleRequiresDraft"
 * (400), "create" (500 on POST), "upload" (400 cover_unsupported_format), "uploadServer" (500), "delete" (400),
 * "deleteGone" (404).
 */
const refusal = (route, name) => {
  switch (name) {
    case "conflict":
      return json(route, { code: "ChapterChanged", message: MESSAGES.conflict, revision: 99 }, 409);
    case "textTooLong":
      return json(
        route,
        { title: "البيانات المرسلة غير صالحة.", status: 400, code: "ValidationFailed", message: MESSAGES.textTooLong, errors: { Content: [MESSAGES.textTooLong] } },
        400
      );
    case "server":
    case "create":
    case "uploadServer":
      return json(route, { code: "ServerError", message: MESSAGES.server }, 500);
    case "gone":
    case "deleteGone":
      return json(route, { code: "ChapterNotFound", message: MESSAGES.chapterNotFound }, 404);
    case "publishAtInPast":
      return json(route, { code: "PublishAtInPast", message: MESSAGES.publishAtInPast }, 400);
    case "scheduleRequiresDraft":
      return json(route, { code: "ScheduleRequiresDraft", message: MESSAGES.scheduleRequiresDraft }, 400);
    case "upload":
      return json(route, { code: "cover_unsupported_format", message: MESSAGES.pictureFormat }, 400);
    case "delete":
      return json(route, { code: "OperationFailed", message: "تعذّر حذف الفصل. حاول مرة أخرى." }, 400);
    default:
      return null;
  }
};

/** Serves the chapter editor's endpoints from `state` (over studioApi); returns the state. */
export const chapterEditorApi = async (page, state = editorState()) => {
  await page.route(/^https:\/\/images\.test\/chapter-images\//, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PICTURE })
  );
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const hold = () => (state.delay ? new Promise((resolve) => setTimeout(resolve, state.delay)) : null);
    const refused = (...names) => {
      const name = names.find((candidate) => state.refuse.has(candidate));
      if (!name) return null;
      state.refuse.delete(name);
      return name;
    };
    let m;

    if (method === "GET" && (m = path.match(/^\/api\/myworks\/([^/]+)\/chapters\/([^/]+)$/))) {
      if (state.slow) await new Promise((resolve) => setTimeout(resolve, state.slow));
      if (state.refuse.has("load")) return json(route, {}, 503);
      const found = state.chapters[m[2]];
      return found ? json(route, found) : json(route, { code: "ChapterNotFound", message: MESSAGES.chapterNotFound }, 404);
    }

    if (method === "POST" && (m = path.match(/^\/api\/novel\/([^/]+)\/chapter$/))) {
      const body = request.postDataJSON();
      state.writes.push({ method, path, dryRun: false, body });
      await hold();
      const name = refused("create", "publishAtInPast", "textTooLong");
      if (name) return refusal(route, name);
      const created = detail(CREATED_ID, m[1], {
        title: body.title,
        status: body.status,
        publishedAt: body.status === "Published" ? at(0) : null,
        publishAt: body.publishAt ?? null,
        revision: 1,
        createdAt: at(0),
        updatedAt: at(0),
        paragraphs: [{ id: "n0", orderIndex: 0, contentType: "text", content: "…", caption: null, commentsCount: 0 }],
      });
      state.chapters[CREATED_ID] = created;
      return json(route, created);
    }

    if (method === "PATCH" && (m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/))) {
      const body = request.postDataJSON();
      const dryRun = url.searchParams.get("dryRun") === "true";
      state.writes.push({ method, path, dryRun, body });
      await hold();
      const chapter = state.chapters[m[2]];
      if (!chapter) return refusal(route, "gone");
      const name = refused("conflict", "textTooLong", "server", "gone", "publishAtInPast", "scheduleRequiresDraft");
      if (name) return refusal(route, name);
      // As the backend (#75): the revision is checked only with the text, by the dry run too; a write without the text
      // answers the chapter's revision as it is now.
      if ("content" in body && body.baseRevision !== undefined && body.baseRevision !== chapter.revision) {
        return json(route, { code: "ChapterChanged", message: MESSAGES.conflict, revision: chapter.revision }, 409);
      }
      if (dryRun) return json(route, state.dryRun ?? { paragraphsRemoved: 0, commentsDeleted: 0, removed: [] });
      if ("content" in body) {
        chapter.revision += 1;
        chapter.title = body.title;
      }
      if (body.status) chapter.status = body.status;
      if (body.status === "Published") chapter.publishAt = null;
      if ("publishAt" in body) chapter.publishAt = body.publishAt;
      chapter.updatedAt = at(0);
      return json(route, { success: true, message: "حُفظ الفصل", revision: chapter.revision, status: chapter.status, publishAt: chapter.publishAt });
    }

    if (method === "DELETE" && (m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/))) {
      state.writes.push({ method, path, dryRun: false, body: null });
      await hold();
      const name = refused("delete", "deleteGone");
      if (name) return refusal(route, name);
      delete state.chapters[m[2]];
      return route.fulfill({ status: 204, body: "" });
    }

    if (method === "POST" && (m = path.match(/^\/api\/novel\/([^/]+)\/chapter-images$/))) {
      state.writes.push({ method, path, dryRun: false, body: null });
      await hold();
      const name = refused("upload", "uploadServer");
      if (name) return refusal(route, name);
      return json(route, { url: UPLOADED_URL });
    }

    return route.fallback();
  });
  return state;
};

/** The writes that reached the API (not the dry runs), as "METHOD path". */
export const sentWrites = (state) => state.writes.filter((write) => !write.dryRun).map((write) => `${write.method} ${write.path}`);
