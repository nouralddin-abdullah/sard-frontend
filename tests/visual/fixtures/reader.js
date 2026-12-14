import { readFileSync } from "node:fs";

// The chapter reader's data for the visual harness (Phase 1C), in the shapes the production API returns. Two novels:
//   NOVEL  the seo-meta fixture novel: three chapters, the second (NOVEL_CHAPTER) with a paragraph comment;
//   BOOK   early access: a long chapter (LONG), a chapter with every block kind (BLOCKS) and a locked one (LOCKED).
// readerApi(page, state) answers every API call the reader makes (GETs from here; every write recorded in
// state.writes and answered as the API does); anything else falls back to the harness' guard (tests/visual/harness.js),
// which serves the rest from the seo-meta fixtures and refuses what has none. Nothing reaches the real API: the chapter
// GET (which counts a read) and the reading progress are answered here.

const API = "https://api-sareed.runasp.net";
const seoFixture = (name) => JSON.parse(readFileSync(new URL(`../../seo-meta/fixtures/${name}.json`, import.meta.url), "utf8"));

export const NOVEL = seoFixture("novel");
export const NOVEL_CHAPTERS = seoFixture("chapters");
/** The second chapter of NOVEL as the reader gets it. */
export const NOVEL_CHAPTER = seoFixture("chapter");

const AUTHOR = { id: "a7b8c9d0-1e2f-4a3b-8c4d-5e6f7a8b9c0d", userName: "noura_writes", displayName: "نورة الساردة", profilePhoto: null };
const BOOK_ID = "b00c0a11-2b22-4c33-8d44-e55f66a77b88";

const SENTENCES = [
  "كان البحر في تلك الليلة أهدأ مما ينبغي، كأنه يخفي شيئًا لا يريد أن يقوله.",
  "وقفت ليان على حافة الرصيف تعدّ الأمواج، وفي يدها الرسالة التي وصلت قبل الغروب.",
  "لم يكن على الظرف اسم مرسل، فقط ختم أحمر باهت وكلمة واحدة: «عودي».",
  "تذكّرت صوت جدّتها وهي تقول إن البيوت القديمة لا تنسى من سكنها، وإن الأبواب تعرف أصحابها.",
  "مشت في الشارع الضيق نحو البيت، والريح تحمل رائحة الملح والخبز من فرن قريب.",
  "كانت النوافذ مغلقة كلها إلا نافذة العليّة، يتسرّب منها ضوء خافت يرتجف مع الهواء.",
  "صعدت الدرج بحذر، وكل درجة تئن تحت قدميها كأنها تحكي حكاية عمرها مئة عام.",
  "في العليّة وجدت صندوقًا خشبيًا مغطّى بالغبار، وعلى غطائه حرفان محفوران بعناية.",
  "فتحته ببطء، فوجدت رسائل مربوطة بشريط أزرق، وصورة قديمة لرجل يبتسم نحو البحر.",
  "جلست على الأرض وبدأت تقرأ، والليل يطول من حولها دون أن تشعر.",
];
const sentence = (i) => SENTENCES[i % SENTENCES.length];
const textParagraph = (id, order, html, commentsCount = 0) => ({ id, content: html, orderIndex: order, contentType: "text", caption: null, commentsCount });

/** A long chapter: forty paragraphs of one to four sentences, a few with comments, one with bold and italic words. */
const longParagraphs = Array.from({ length: 40 }, (_, i) => {
  const words = Array.from({ length: 1 + (i % 4) }, (_, k) => sentence(i + k)).join(" ");
  const html = i === 3 ? `${sentence(3)} قالت لنفسها: <em>لن أعود هذه المرة</em>، ثم <strong>فتحت الباب</strong>.` : words;
  return textParagraph(`1a0e0000-0000-4000-8000-${String(i).padStart(12, "0")}`, i, html, [2, 7, 15].includes(i) ? [3, 12, 1][[2, 7, 15].indexOf(i)] : 0);
});

const LONG_ID = "c1a2b3c4-0000-4000-8000-000000000001";
const BLOCKS_ID = "c1a2b3c4-0000-4000-8000-000000000002";
const LOCKED_ID = "c1a2b3c4-0000-4000-8000-000000000003";

export const LONG = {
  id: LONG_ID,
  novelId: BOOK_ID,
  title: "الرسالة الأولى",
  author: AUTHOR,
  // Its own thread (3 top-level comments) and its paragraphs' (12 + 3): the API counts top-level comments only.
  commentsCount: 3,
  totalCommentsCount: 18,
  publishedAt: "2026-11-02T18:00:00.0000000Z",
  nextChapterSlug: null,
  paragraphs: longParagraphs,
  isLocked: false,
  lockMessage: null,
  unlocksAt: null,
};

export const MAP_URL = "https://images.test/chapter-images/map.webp";

/** Every block kind of chapter format v1: centered, quotes (two in a row join), a scene break, a picture, a new kind. */
export const BLOCKS = {
  id: BLOCKS_ID,
  novelId: BOOK_ID,
  title: "العليّة",
  author: AUTHOR,
  commentsCount: 0,
  totalCommentsCount: 4,
  publishedAt: "2026-11-09T18:00:00.0000000Z",
  nextChapterSlug: null,
  isLocked: false,
  lockMessage: null,
  unlocksAt: null,
  paragraphs: [
    textParagraph("b10c0000-0000-4000-8000-000000000000", 0, `كان <strong>الليل</strong> طويلاً<br>والريح تعوي فوق السطوح. قالت: <em>لم أرحل</em> بعد.`, 2),
    { id: "b10c0000-0000-4000-8000-000000000001", orderIndex: 1, contentType: "center", content: "يا بحرُ هل تذكرني؟<br>أنا التي كتبتُ اسمها على رملك", caption: null, commentsCount: 0 },
    { id: "b10c0000-0000-4000-8000-000000000002", orderIndex: 2, contentType: "quote", content: "عزيزتي ليان،<br>لا تنتظريني عند الميناء.", caption: null, commentsCount: 1 },
    { id: "b10c0000-0000-4000-8000-000000000003", orderIndex: 3, contentType: "quote", content: "سأعود حين يهدأ البحر. <em>وعد.</em>", caption: null, commentsCount: 0 },
    textParagraph("b10c0000-0000-4000-8000-000000000004", 4, sentence(4)),
    { id: "b10c0000-0000-4000-8000-000000000005", orderIndex: 5, contentType: "break", content: "* * *", caption: null, commentsCount: 0 },
    textParagraph("b10c0000-0000-4000-8000-000000000006", 6, `${sentence(6)} ${sentence(7)}`),
    { id: "b10c0000-0000-4000-8000-000000000007", orderIndex: 7, contentType: "image", content: MAP_URL, caption: "خريطة <b>المدينة</b> القديمة", commentsCount: 1 },
    { id: "b10c0000-0000-4000-8000-000000000008", orderIndex: 8, contentType: "poster", content: "نوع جديد يُعرض نصًا", caption: null, commentsCount: 0 },
    textParagraph("b10c0000-0000-4000-8000-000000000009", 9, sentence(9)),
  ],
};

/** Early access: no text for this reader, the API's message, and when it opens to everyone. */
export const LOCKED = {
  id: LOCKED_ID,
  novelId: BOOK_ID,
  title: "ليلة العاصفة",
  author: AUTHOR,
  commentsCount: 0,
  totalCommentsCount: 0,
  publishedAt: "2026-12-12T18:00:00.0000000Z",
  nextChapterSlug: null,
  paragraphs: [],
  isLocked: true,
  lockMessage: "هذا الفصل ضمن الوصول المبكر. اشترك لتقرأ الفصول المقفلة كلها فور نشرها.",
  unlocksAt: "2026-12-24T18:00:00Z",
};

const listItem = (chapter, n, extra = {}) => ({
  id: chapter.id,
  novelId: BOOK_ID,
  title: chapter.title,
  status: "Published",
  paragraphsCount: chapter.paragraphs.length,
  totalCommentsCount: chapter.totalCommentsCount,
  viewsCount: 900 - n * 100,
  createdAt: chapter.publishedAt.replace("Z", ""),
  publishedAt: chapter.publishedAt,
  isLocked: chapter.isLocked,
  unlocksAt: chapter.unlocksAt,
  isEarlyAccess: chapter.isLocked,
  ...extra,
});

export const BOOK_CHAPTERS = [listItem(LONG, 1), listItem(BLOCKS, 2), listItem(LOCKED, 3)];

export const BOOK = {
  id: BOOK_ID,
  title: "رسائل من البحر",
  slug: "b00c0-رسائل-من-البحر",
  genresList: [{ id: 2, name: "Romance", slug: "romance" }],
  coverImageUrl: `https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/novel-covers/${BOOK_ID}/0a1b2c3d4e5f60718293a4b5c6d7e8f9/960.webp`,
  summary: "رسائل قديمة في عليّة بيت على البحر تقود ليان إلى سرّ عائلتها.",
  status: "Ongoing",
  totalViews: 5400,
  lastUpdatedAt: "2026-12-12T18:00:00.0000000",
  createdAt: "2026-10-20T12:00:00.0000000",
  totalAverageScore: 4.5,
  reviewCount: 2,
  chapterCount: BOOK_CHAPTERS.length,
  isDraft: false,
  author: AUTHOR,
};

export const BOOK_PRIVILEGE = { isEnabled: true, subscriptionCost: 500, lockedChaptersCount: 1, isSubscribed: false };

const READER_1 = { id: "u0000000-0000-4000-8000-000000000001", userName: "samar", displayName: "سمر", profilePhoto: null };
const READER_2 = { id: "u0000000-0000-4000-8000-000000000002", userName: "khaled_reads", displayName: "Khaled", profilePhoto: null };
const comment = (id, user, content, extra = {}) => ({
  id,
  user,
  content,
  attachedImageUrl: null,
  likesCount: 0,
  isLikedByCurrentUser: false,
  createdAt: "2026-12-13T20:15:00.0000000Z",
  totalRepliesCount: 0,
  hasMoreReplies: false,
  ...extra,
});

/** The comments of each thread (a chapter's or a paragraph's), by its id; replies by their parent's id. */
const THREADS = {
  [NOVEL_CHAPTER.id]: [comment("cc000000-0000-4000-8000-000000000001", READER_1, "فصل جميل جدًا، أحببت وصف الصحراء.", { likesCount: 4, totalRepliesCount: 2 })],
  [LONG.id]: [
    comment("cc000000-0000-4000-8000-000000000011", READER_1, "بداية مشوّقة! متى الفصل القادم؟", { likesCount: 7, totalRepliesCount: 2 }),
    comment("cc000000-0000-4000-8000-000000000012", AUTHOR, "شكرًا لكم جميعًا، الفصل القادم يوم الجمعة.", { likesCount: 12 }),
    comment("cc000000-0000-4000-8000-000000000013", READER_2, "This chapter was beautiful, can't wait for more!\nسلمت يداك.", { likesCount: 1 }),
  ],
  [BLOCKS.id]: [],
  [LONG.paragraphs[2].id]: [
    comment("cc000000-0000-4000-8000-000000000021", READER_2, "هذه الجملة أبكتني.", { likesCount: 2 }),
    comment("cc000000-0000-4000-8000-000000000022", READER_1, "وأنا أيضًا 💙", { likesCount: 0 }),
    comment("cc000000-0000-4000-8000-000000000023", AUTHOR, "كتبتها وأنا أفكر في جدّتي.", { likesCount: 5 }),
  ],
  [NOVEL_CHAPTER.paragraphs[1].id]: [comment("cc000000-0000-4000-8000-000000000031", READER_1, "تخيّلت المشهد كأنني هناك.")],
};
const REPLIES = {
  "cc000000-0000-4000-8000-000000000001": [comment("cc000000-0000-4000-8000-000000000101", AUTHOR, "شكرًا لكِ!"), comment("cc000000-0000-4000-8000-000000000102", READER_2, "متفق تمامًا")],
  "cc000000-0000-4000-8000-000000000011": [comment("cc000000-0000-4000-8000-000000000111", AUTHOR, "يوم الجمعة إن شاء الله."), comment("cc000000-0000-4000-8000-000000000112", READER_2, "ننتظره!")],
};

const pageOf = (items) => ({ items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });

/**
 * A fresh state for one test: every write the page made ("METHOD /path"), every GET's path (`reads`), the likes, the
 * subscription and the comment threads (a test may replace them: `threads`).
 */
export const readerState = (overrides = {}) => ({
  writes: [],
  reads: [],
  liked: new Set(),
  subscribed: false,
  threads: structuredClone(THREADS),
  replies: structuredClone(REPLIES),
  ...overrides,
});

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const CHAPTERS_BY_ID = { [LONG.id]: LONG, [BLOCKS.id]: BLOCKS, [LOCKED.id]: LOCKED };

/** Answers the reader's API calls for this test (registered after preparePage, so it is asked first). */
export const readerApi = async (page, state) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    let m;

    if (method === "GET") {
      state.reads.push(`${path}${url.search}`);
      // Every public novel (the renamed-novel look-up, useOldSlugRedirect).
      if (path === "/api/novel") {
        const items = [NOVEL, BOOK].map(({ id, slug, title, createdAt }) => ({ id, slug, title, createdAt }));
        return json(route, { items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });
      }
      if (path === `/api/novel/${BOOK.slug}`) return json(route, BOOK);
      if ((m = path.match(/^\/api\/novel\/([^/]+)$/)) && m[1] !== NOVEL.slug && !/^[0-9a-f-]{36}$/.test(m[1])) {
        return route.fulfill({ status: 404, contentType: "text/plain", body: "This novel wasn't found" });
      }
      if (path === `/api/novel/${BOOK.id}/chapter`) {
        // A test can hold the chapter list back (state.listDelayMs) or make it fail (state.listFails).
        if (state.listDelayMs) await new Promise((resolve) => setTimeout(resolve, state.listDelayMs));
        if (state.listFails) return json(route, { message: "حدث خطأ في الخادم" }, 500);
        return json(route, state.subscribed ? BOOK_CHAPTERS.map((c) => ({ ...c, isLocked: false })) : BOOK_CHAPTERS);
      }
      if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/)) && m[1] === BOOK.id) {
        const chapter = CHAPTERS_BY_ID[m[2].toLowerCase()];
        if (!chapter) return json(route, { code: "ChapterNotFound", message: "الفصل غير موجود" }, 404);
        if (chapter === LOCKED && state.subscribed) {
          return json(route, { ...LOCKED, isLocked: false, lockMessage: null, unlocksAt: null, paragraphs: LONG.paragraphs.slice(0, 6) });
        }
        return json(route, chapter);
      }
      if (path === `/api/novel/${BOOK.id}/privilege`) return json(route, { ...BOOK_PRIVILEGE, isSubscribed: state.subscribed });
      if ((m = path.match(/^\/api\/comment\/(?:chapter|paragraph)\/([0-9a-f-]{36})$/))) {
        const items = (state.threads[m[1]] ?? []).map((c) => ({ ...c, isLikedByCurrentUser: state.liked.has(c.id) }));
        return json(route, pageOf(items));
      }
      if ((m = path.match(/^\/api\/comment\/chapter\/comments\/([^/]+)$/))) return json(route, pageOf(state.replies[m[1]] ?? []));
      if (path === "/api/app/config") {
        return json(route, { android: { minVersion: "1.0.0", latestVersion: "1.0.0" }, ios: { minVersion: "1.0.0", latestVersion: "1.0.0" }, maintenance: { enabled: false, messageAr: null }, gifts: { messageMaxLength: 200 } });
      }
      if (path === "/api/gift") return json(route, []);
      if (path === "/api/wallet") return json(route, { currentBalance: 2500, withdrawable: 0, pendingEarnings: 0, nextReleaseAt: null });
      return route.fallback();
    }

    // Writes: recorded, and answered as the API answers them.
    state.writes.push(`${method} ${path}`);
    if (method === "POST" && /^\/api\/library\/track-progress\/[^/]+$/.test(path)) {
      return json(route, { success: true, message: "Reading progress tracked successfully" });
    }
    if (method === "POST" && (m = path.match(/^\/api\/comment\/(chapter|paragraph)\/([0-9a-f-]{36})$/))) {
      return route.fulfill({ status: 201, body: "" });
    }
    if (method === "POST" && (m = path.match(/^\/api\/comment\/([^/]+)\/like$/))) {
      state.liked.add(m[1]);
      return json(route, { success: true });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/comment\/([^/]+)\/unlike$/))) {
      state.liked.delete(m[1]);
      return json(route, { success: true });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/comment\/([^/]+)$/))) {
      for (const key of Object.keys(state.threads)) state.threads[key] = state.threads[key].filter((c) => c.id !== m[1]);
      return route.fulfill({ status: 204 });
    }
    if (method === "POST" && (m = path.match(/^\/api\/novel\/([^/]+)\/privilege\/subscribe$/))) {
      state.subscribed = true;
      return json(route, { success: true });
    }
    if (method === "POST" && path === "/api/reports") {
      return json(route, { id: "r1", ...request.postDataJSON(), status: "Open", createdAt: new Date().toISOString() }, 201);
    }
    return route.fallback();
  });
};

/** A chapter's address in the reader. */
export const readerPath = (novel, chapter) => `/novel/${encodeURIComponent(novel.slug)}/chapter/${chapter.id}`;
