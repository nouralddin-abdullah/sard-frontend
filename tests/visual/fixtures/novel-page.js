import { readFileSync } from "node:fs";
import { HOME_NOVELS } from "./home.js";

// The novel page's data for the visual harness (Phase 1B), in the shapes the production API returns. Four novels:
//   NOVEL     the seo-meta fixture novel: three free chapters, two reviews, a wiki of three entries;
//   EARLY     early access: five chapters, the last two locked (one with a date it becomes free), a subscription;
//   EMPTY     nothing published yet (noindex), no wiki;
//   LONG      a very long title, complete, two chapters.
// novelApi(page, state) answers every API call these pages make (GETs from here, every write recorded and answered as
// the API does); anything else falls back to the harness' guard (tests/visual/harness.js), which serves the shell and
// refuses the rest. Nothing reaches the real API.

const API = "https://api-sareed.runasp.net";
const seoFixture = (name) => JSON.parse(readFileSync(new URL(`../../seo-meta/fixtures/${name}.json`, import.meta.url), "utf8"));

export const NOVEL = seoFixture("novel");
const CHAPTERS = seoFixture("chapters");
/** A chapter of NOVEL as the reader gets it (GET /api/novel/{id}/chapter/{chapterId}). */
export const NOVEL_CHAPTER = seoFixture("chapter");
const REVIEWS = seoFixture("reviews");
const ENTITIES = seoFixture("wiki-entities");

const AUTHOR_B = {
  id: "9c1d2e3f-4a5b-4c6d-8e7f-a0b1c2d3e4f5",
  userName: "samar_writes",
  displayName: "سمر الكاتبة",
  profilePhoto: null,
};

const chapter = (novelId, n, title, extra = {}) => ({
  id: `${novelId.slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`,
  novelId,
  title,
  status: "Published",
  paragraphsCount: 12,
  totalCommentsCount: n,
  viewsCount: 2400 - n * 300,
  createdAt: `2026-10-0${n}T10:00:00.0000000`,
  publishedAt: `2026-10-0${n}T10:00:00.0000000Z`,
  isLocked: false,
  unlocksAt: null,
  isEarlyAccess: false,
  ...extra,
});

const base = (id, slug, title, extra = {}) => ({
  id,
  title,
  slug,
  genresList: [{ id: 2, name: "Romance", slug: "romance" }, { id: 6, name: "Drama", slug: "drama" }],
  coverImageUrl: `https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/novel-covers/${id}/0a1b2c3d4e5f60718293a4b5c6d7e8f9/960.webp`,
  summary:
    "تعود ليان إلى بيت جدّتها في الإسكندرية بعد عشر سنوات من الغياب، فتجد في العليّة صندوقًا من الرسائل لم يُفتح قط.\nكل رسالة تقودها إلى سرّ جديد عن عائلتها، وعن رجل أحبّته جدّتها ثم اختفى في ليلة عاصفة. بين البحر والذكريات، تكتشف ليان أن بعض الحكايات لا تنتهي، بل تنتظر من يكملها.\nرواية عن الحب والفقد والبيوت التي تحفظ أسرار ساكنيها.",
  status: "Ongoing",
  totalViews: 12840,
  lastUpdatedAt: "2026-12-10T19:42:10.5512304",
  createdAt: "2026-09-02T14:05:33.1180042",
  averageWritingQualityScore: 4.0,
  averageUpdatingStabilityScore: 3.5,
  averageCharacterDevelopmentScore: 4.5,
  averageWorldBuildingScore: 4.0,
  totalAverageScore: 4.0,
  reviewCount: 0,
  chapterCount: 0,
  isDraft: false,
  author: AUTHOR_B,
  ...extra,
});

const EARLY_ID = "e0a1b2c3-d4e5-4f60-8172-839405a6b7c8";
export const EARLY_CHAPTERS = [
  chapter(EARLY_ID, 1, "الرسالة الأولى"),
  chapter(EARLY_ID, 2, "العليّة"),
  chapter(EARLY_ID, 3, "رجل من الماضي"),
  chapter(EARLY_ID, 4, "ليلة العاصفة", { isLocked: true, isEarlyAccess: true, unlocksAt: "2026-12-24T18:00:00Z", viewsCount: 0 }),
  chapter(EARLY_ID, 5, "ما تخفيه الأمواج", { isLocked: true, isEarlyAccess: true, viewsCount: 0 }),
];
export const EARLY = base(EARLY_ID, "e0a1b-رسائل-العليّة", "رسائل العليّة", {
  chapterCount: EARLY_CHAPTERS.length,
  reviewCount: 3,
  totalAverageScore: 4.2,
});
export const EARLY_PRIVILEGE = { isEnabled: true, subscriptionCost: 500, lockedChaptersCount: 2, isSubscribed: false };

const EMPTY_ID = "f1b2c3d4-e5f6-4a07-8b18-c29d3e4f5a6b";
export const EMPTY = base(EMPTY_ID, "f1b2c-بداية-لم-تُكتب", "بداية لم تُكتب", {
  summary: "رواية جديدة تبدأ قريبًا.",
  totalViews: 12,
  averageWritingQualityScore: 0,
  averageUpdatingStabilityScore: 0,
  averageCharacterDevelopmentScore: 0,
  averageWorldBuildingScore: 0,
  totalAverageScore: 0,
  genresList: [{ id: 5, name: "Mystery", slug: "mystery" }],
});

const LONG_ID = "a2c3d4e5-f6a7-4b08-9c19-d2a3e4f5a6b7";
export const LONG_CHAPTERS = [chapter(LONG_ID, 1, "البداية"), chapter(LONG_ID, 2, "النهاية التي لم يتوقعها أحد من أهل المدينة القديمة")];
export const LONG = base(
  LONG_ID,
  "a2c3d-حكاية",
  "حكاية الفتاة التي عبرت الصحراء الكبرى وحدها بحثًا عن أخيها المفقود في مدن الملح والذهب (مكتملة)",
  { status: "Completed", chapterCount: LONG_CHAPTERS.length, reviewCount: 1, totalAverageScore: 5, author: { ...AUTHOR_B, displayName: "عبدالرحمن بن محمد الأنصاري المعروف بأبي الطيب" } }
);

export const NOVELS = [NOVEL, EARLY, EMPTY, LONG];
const CHAPTERS_OF = { [NOVEL.id]: CHAPTERS, [EARLY.id]: EARLY_CHAPTERS, [EMPTY.id]: [], [LONG.id]: LONG_CHAPTERS };

/** The account's novels (GET /api/myworks/user/{id}): the page's novel, three others with chapters, one without. */
const worksOf = (novel) => [
  { ...novel, wordsCount: null },
  ...HOME_NOVELS.slice(8, 11).map((other) => ({ ...other, chapterCount: 7, isDraft: false, wordsCount: null })),
  { ...HOME_NOVELS[11], chapterCount: 0, isDraft: false, wordsCount: null },
];

/** Recommendations (GET /api/novel/{id}/recommendations): one of the author's (left out by the page) and eight more. */
const recommendationsFor = (novel, count) =>
  [HOME_NOVELS[9], ...HOME_NOVELS.slice(14, 22)]
    .filter((other) => other.id !== novel.id)
    .slice(0, count)
    .map((other, index) => ({
      id: other.id,
      title: other.title,
      slug: other.slug,
      coverImageUrl: other.coverImageUrl,
      summary: other.summary,
      status: other.status,
      totalViews: other.totalViews,
      chapterCount: index === 3 ? 0 : 6 + index,
      similarityScore: 5 - index * 0.3,
    }));

export const SUPPORTERS = [
  { userId: "s1", userName: "nour_reader", displayName: "نور القارئة", profilePhoto: null, totalPointsGifted: 12500, totalGiftsCount: 14, rank: 1 },
  { userId: "s2", userName: "khaled99", displayName: "خالد", profilePhoto: null, totalPointsGifted: 3000, totalGiftsCount: 4, rank: 2 },
  { userId: "s3", userName: "mona.k", displayName: "Mona K.", profilePhoto: null, totalPointsGifted: 1500, totalGiftsCount: 2, rank: 3 },
  { userId: "s4", userName: "sami", displayName: "سامي", profilePhoto: null, totalPointsGifted: 500, totalGiftsCount: 1, rank: 4 },
];

const ROSE = { id: "ec16dfde-71b8-4e23-8ff5-d1846cdf2036", name: "Rose", nameAr: "وردة", imageUrl: "", cost: 100, isActive: true, createdAt: "2026-01-01T00:00:00Z" };
const CROWN = { id: "48bdfb35-9f2c-4198-80c1-58f28eb648ef", name: "Crown", nameAr: "تاج", imageUrl: "", cost: 1000, isActive: true, createdAt: "2026-01-01T00:00:00Z" };
const giftItem = (id, novel, sender, gift, count, message, hoursAgo) => ({
  id,
  gift,
  novelId: novel.id,
  novelSlug: novel.slug,
  senderUserName: sender.userName,
  senderDisplayName: sender.displayName,
  senderProfilePhoto: null,
  count,
  totalCost: gift.cost * count,
  createdAt: new Date(Date.now() - hoursAgo * 3600000).toISOString(),
  message,
});
export const giftsFor = (novel) => [
  giftItem("a1000000-0000-4000-8000-000000000001", novel, SUPPORTERS[0], CROWN, 2, "شكرًا على هذه الرواية الجميلة، الفصل الأخير كان رائعًا وأنتظر التالي بفارغ الصبر 🌹", 3),
  giftItem("a1000000-0000-4000-8000-000000000002", novel, SUPPORTERS[2], ROSE, 1, "Keep going! استمري 💪", 30),
  giftItem("a1000000-0000-4000-8000-000000000003", novel, SUPPORTERS[3], ROSE, 3, null, 50),
];

/** The member's reading progress in a novel: stopped at the chapter at `index` (0-based) of its list. */
export const progressAt = (novel, index) => {
  const list = CHAPTERS_OF[novel.id];
  return {
    hasProgress: true,
    progress: {
      novelId: novel.id,
      lastReadChapterId: list[index].id,
      lastReadChapterNumber: index + 1,
      progressPercentage: Math.round(((index + 1) / list.length) * 100),
      lastReadAt: "2026-12-12T18:00:00Z",
    },
  };
};

const reviewsPage = (novel, url, state) => {
  const items = novel.id === NOVEL.id ? REVIEWS.reviews : [];
  const sorting = url.searchParams.get("sorting");
  const reviews = (sorting === "newest" ? [...items].reverse() : items).map((review) => ({
    ...review,
    isLikedByCurrentUser: state.liked.has(review.id),
    likeCount: review.likeCount + (state.liked.has(review.id) ? 1 : 0),
  }));
  return {
    reviews,
    currentUserReview: state.myReview?.novelId === novel.id ? state.myReview.review : null,
    totalCount: reviews.length,
    pageSize: 10,
    currentPage: 1,
    totalPages: novel.id === NOVEL.id ? 2 : 1,
  };
};

/**
 * A fresh state for one test: who is signed in (the harness' setSession and token cookie do that), her progress per
 * novel id, her review, the likes, every write the page made ("METHOD /path") and every GET's path (`reads`).
 */
export const novelState = (overrides = {}) => ({
  progress: {},
  privilege: { [EARLY.id]: EARLY_PRIVILEGE },
  myReview: null,
  liked: new Set(),
  writes: [],
  reads: [],
  novels: NOVELS,
  ...overrides,
});

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Answers the novel page's API calls for this test (registered after preparePage, so it is asked first). */
export const novelApi = async (page, state) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const novelById = (id) => state.novels.find((novel) => novel.id === id);
    let m;

    if (method === "GET") {
      state.reads.push(path);
      if (path === "/api/novel") {
        return json(route, { items: state.novels.map(({ id, slug, title, createdAt }) => ({ id, slug, title, createdAt })), totalPages: 1, totalItemsCount: state.novels.length, itemsFrom: 1, itemsTo: state.novels.length });
      }
      if ((m = path.match(/^\/api\/novel\/([^/]+)$/)) && !/^[0-9a-f-]{36}$/.test(m[1])) {
        const novel = state.novels.find((item) => item.slug === m[1]);
        if (!novel) return route.fulfill({ status: 404, contentType: "text/plain", body: "This novel wasn't found" });
        // Her review counts once it is posted, as the API counts it.
        return json(route, state.myReview?.novelId === novel.id ? { ...novel, reviewCount: novel.reviewCount + 1 } : novel);
      }
      if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/)) && m[1] === NOVEL.id && m[2].toLowerCase() === NOVEL_CHAPTER.id) {
        return json(route, NOVEL_CHAPTER);
      }
      if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter$/)) && novelById(m[1])) return json(route, CHAPTERS_OF[m[1]] ?? []);
      if ((m = path.match(/^\/api\/novel\/([^/]+)\/privilege$/))) {
        const privilege = state.privilege[m[1]];
        return privilege ? json(route, privilege) : json(route, { isEnabled: false, subscriptionCost: 0, lockedChaptersCount: 0, isSubscribed: false });
      }
      if ((m = path.match(/^\/api\/novel\/([^/]+)\/recommendations$/)) && novelById(m[1])) {
        return json(route, recommendationsFor(novelById(m[1]), Number(url.searchParams.get("count")) || 10));
      }
      if ((m = path.match(/^\/api\/library\/novel\/([^/]+)\/progress$/))) {
        return json(route, state.progress[m[1]] ?? { hasProgress: false, progress: null });
      }
      if ((m = path.match(/^\/api\/myworks\/user\/([^/]+)$/))) {
        const novel = state.novels.find((item) => item.author?.id === m[1]);
        const items = novel ? worksOf(novel) : [];
        return json(route, { items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });
      }
      if ((m = path.match(/^\/api\/gift\/novel\/([^/]+)\/top-supporters$/))) {
        return json(route, m[1] === EMPTY.id ? [] : SUPPORTERS);
      }
      if ((m = path.match(/^\/api\/gift\/novel\/([^/]+)$/)) && novelById(m[1])) {
        const items = m[1] === EMPTY.id ? [] : giftsFor(novelById(m[1]));
        return json(route, { items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });
      }
      if ((m = path.match(/^\/api\/novels\/([^/]+)\/entities$/)) && m[1] !== NOVEL.id) {
        return json(route, { items: [], totalPages: 0, totalItemsCount: 0, itemsFrom: 1, itemsTo: 0 });
      }
      if ((m = path.match(/^\/api\/([0-9a-f-]{36})$/)) && novelById(m[1])) return json(route, reviewsPage(novelById(m[1]), url, state));
      if (path === "/api/app/config") {
        return json(route, { android: { minVersion: "1.0.0", latestVersion: "1.0.0" }, ios: { minVersion: "1.0.0", latestVersion: "1.0.0" }, maintenance: { enabled: false, messageAr: null }, gifts: { messageMaxLength: 200 } });
      }
      if (path === "/api/wallet") return json(route, { currentBalance: 2500, withdrawable: 0, pendingEarnings: 0, nextReleaseAt: null });
      return route.fallback();
    }

    // Writes: recorded, and answered as the API answers them.
    state.writes.push(`${method} ${path}`);
    if (method === "POST" && path === "/api/gift/send") return json(route, { success: true, message: "تم إرسال الهدية" });
    if (method === "POST" && path === "/api/reports") {
      return json(route, { id: "r1", ...request.postDataJSON(), status: "Open", createdAt: new Date().toISOString() }, 201);
    }
    if ((m = path.match(/^\/api\/([0-9a-f-]{36})\/reviews\/([^/]+)\/like$/)) && method === "POST") {
      state.liked.add(m[2]);
      return json(route, { success: true, message: "Review Liked successfully" });
    }
    if ((m = path.match(/^\/api\/([0-9a-f-]{36})\/reviews\/([^/]+)\/unlike$/)) && method === "DELETE") {
      state.liked.delete(m[2]);
      return json(route, { success: true, message: "Review unliked successfully" });
    }
    if ((m = path.match(/^\/api\/([0-9a-f-]{36})$/)) && method === "POST") {
      const body = request.postDataJSON();
      const review = {
        id: "de57bb79-aee6-463d-7a3f-08de485ed899",
        ...body,
        totalAverageScore: (body.writingQualityScore + body.updatingStabilityScore + body.characterDevelopmentScore + body.worldBuildingScore) / 4,
        likeCount: 0,
        createdAt: new Date().toISOString().replace("Z", ""),
        updatedAt: null,
      };
      state.myReview = { novelId: m[1], review, body };
      return json(route, { success: true, message: "تم نشر مراجعتك", review });
    }
    if ((m = path.match(/^\/api\/([0-9a-f-]{36})$/)) && method === "DELETE") {
      state.myReview = null;
      return route.fulfill({ status: 204 });
    }
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/privilege\/subscribe$/)) && method === "POST") {
      state.privilege[m[1]] = { ...state.privilege[m[1]], isSubscribed: true };
      return json(route, { success: true });
    }
    if (/^\/api\/readinglist\/[^/]+\/novels\/[^/]+$/.test(path) && method === "POST") return json(route, { success: true });
    return route.fallback();
  });
};

/** The address of a novel's page. */
export const novelPath = (novel) => `/novel/${encodeURIComponent(novel.slug)}`;
