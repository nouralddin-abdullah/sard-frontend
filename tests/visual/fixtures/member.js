import { HOME_NOVELS } from "./home.js";
import { ME } from "./api.js";

// Phase 3A, the member pages (tests/visual/member-pages.spec.js): the library (GET /api/library/reading-progress), one
// reading list (GET /api/readinglist/{id}) and the notifications (GET /api/notifications, /unread-count), shaped as
// the backend's ReadingProgressDTO, ReadingListDetailDTO and NotificationDto (Sareed-novels-backend, read-only). Every
// write the pages make is answered here and recorded in state.writes; the visual harness refuses any other non-GET.

export const API = "https://api-sareed.runasp.net";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
// The API's dates come without the "Z" (UTC): the pages must read them as UTC.
const agoNoZ = (ms) => ago(ms).replace("Z", "");
const chapterId = (n) => `8d2e4f6a-1b3c-4d5e-8f90-${String(n).padStart(12, "0")}`;

const LONG_TITLE = "رواية طويلة العنوان جدًا عن مدينة الأبراج السبعة وأسرار الحرّاس الذين لا ينامون أبدًا";

/** 24 novels in her library, newest read first (two pages of 20). */
export const LIBRARY = HOME_NOVELS.slice(0, 24).map((novel, index) => {
  const total = 10 + (index % 7) * 6;
  const number = Math.max(1, Math.round(total * ((index * 37) % 100) / 100));
  return {
    novelId: novel.id,
    title: index === 2 ? LONG_TITLE : novel.title,
    slug: novel.slug,
    coverImageUrl: novel.coverImageUrl,
    totalChapters: total,
    totalAverageScore: novel.totalAverageScore,
    totalViews: novel.totalViews,
    lastReadChapterId: chapterId(index + 1),
    lastReadChapterNumber: number,
    lastReadChapterTitle: index === 2 ? "الفصل الثالث عشر: حين انطفأت المشاعل في الممر الشمالي وعاد الحرّاس" : `الفصل ${number}: ليلة في الصحراء`,
    progressPercentage: Number(((number / total) * 100).toFixed(2)),
    // The last one was read more than a year ago: its time is a date, in Arabic.
    lastReadAt: agoNoZ(index === 23 ? 400 * DAY : index * 7 * HOUR + 40 * 60e3),
    notifyNewChapters: index !== 1,
    lastChapterPublishedAt: index % 4 === 0 ? ago(index * 3 * HOUR + HOUR) : ago(30 * DAY),
    newChaptersCount: index === 0 ? 1 : index === 4 ? 3 : index === 8 ? 12 : 0,
    author: { userName: novel.author.userName, displayName: novel.author.displayName, profilePhoto: novel.author.profilePhoto },
  };
});

export const LIST_ID = "7a1c2e3f-0000-4000-8000-000000000001";
export const OTHER_LIST_ID = "7a1c2e3f-0000-4000-8000-000000000009";
export const EMPTY_LIST_ID = "7a1c2e3f-0000-4000-8000-000000000002";
/** Someone else's private list: the API answers 403 ReadingListPrivate (guests too). */
export const PRIVATE_LIST_ID = "7a1c2e3f-0000-4000-8000-000000000003";

const inList = (novel, index) => ({
  novelId: novel.id,
  title: index === 1 ? LONG_TITLE : novel.title,
  slug: novel.slug,
  coverImageUrl: novel.coverImageUrl,
  summary: novel.summary,
  totalAverageScore: novel.totalAverageScore,
  reviewCount: novel.totalAverageScore > 0 ? 3 + index * 4 : 0,
  genres: (novel.genresList ?? []).map((genre) => genre.name),
  orderIndex: index,
  addedAt: agoNoZ((index + 1) * DAY),
  author: { id: novel.author.id, userName: novel.author.userName, displayName: novel.author.displayName, profilePhoto: novel.author.profilePhoto },
});

const OWNER = { ownerUserId: ME.id, ownerUserName: ME.userName, ownerDisplayName: ME.displayName, ownerProfilePhoto: null };
const OTHER_OWNER = { ownerUserId: "u-other", ownerUserName: "noor_reads", ownerDisplayName: "نور القارئة", ownerProfilePhoto: null };

const list = (id, overrides) => ({
  id,
  name: "روايات أحببتها",
  description: "روايات قرأتها في ليلة واحدة ولم أستطع تركها.\nأنصح بها لكل من يحب الفانتازيا والمغامرة.",
  coverImageUrl: null,
  isPublic: true,
  novelsCount: 6,
  followersCount: 2,
  createdAt: "2026-10-01T10:00:00",
  updatedAt: "2026-12-10T10:00:00",
  ...OWNER,
  novels: HOME_NOVELS.slice(0, 6).map(inList),
  isOwner: true,
  isFollowing: false,
  ...overrides,
});

/** The reading lists by id: hers (owner), someone else's (follow), and her empty private one. */
export const LISTS = {
  [LIST_ID]: list(LIST_ID, {}),
  [OTHER_LIST_ID]: list(OTHER_LIST_ID, {
    ...OTHER_OWNER,
    name: "Fantasy picks: أفضل ما قرأت هذا العام",
    description: null,
    coverImageUrl: "https://images.test/list-cover.jpg",
    followersCount: 1250,
    novels: HOME_NOVELS.slice(6, 9).map(inList),
    novelsCount: 3,
    isOwner: false,
  }),
  [EMPTY_LIST_ID]: list(EMPTY_LIST_ID, { name: "للقراءة لاحقًا", description: null, isPublic: false, novelsCount: 0, followersCount: 0, novels: [] }),
  [PRIVATE_LIST_ID]: list(PRIVATE_LIST_ID, { ...OTHER_OWNER, name: "قائمة سرّية", isPublic: false, isOwner: false }),
};

const novel = HOME_NOVELS[0];
const renamedSlug = `${novel.slug.slice(0, 5)}-اسم-جديد`;
const base = (id, type, minutesAgo, extra) => ({
  id: `e0000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  type,
  actorId: "u-other",
  actorDisplayName: "نور",
  actorProfilePhoto: null,
  message: "",
  actionUrl: "/notifications",
  isRead: false,
  createdAt: agoNoZ(minutesAgo * 60e3),
  relatedEntityId: null,
  relatedEntityType: null,
  novelId: null,
  novelSlug: null,
  novelTitle: null,
  chapterId: null,
  chapterTitle: null,
  readingListName: null,
  giftId: null,
  giftNameAr: null,
  giftCount: null,
  giftTransactionId: null,
  giftMessage: null,
  ...extra,
});

export const GIFT_TRANSACTION_ID = "a0000000-0000-4000-8000-000000000001";
export const GIFT_MESSAGE = "شكراً لكِ على هذه الرواية الرائعة! الفصل الأخير جعلني أبكي من شدة جماله، وأنتظر الفصل القادم بفارغ الصبر 🌹";

/**
 * One notification of each type the server sends (Infrastructure/Services/NotificationService.cs), with the actionUrl it
 * writes, then old ones to fill two pages. `expected` is where each must lead (the deep-link matrix).
 */
export const NOTIFICATION_TYPES = [
  {
    expected: `/novel/${novel.slug}/chapter/${chapterId(1)}`,
    item: base(1, "NewChapterInLibrary", 5, {
      actorId: novel.id, actorDisplayName: novel.title, actorProfilePhoto: novel.coverImageUrl,
      message: `فصل جديد في «${novel.title}»: الفصل الأخير`, actionUrl: `/novel/${novel.slug}/chapter/${chapterId(1)}`,
      relatedEntityId: chapterId(1), relatedEntityType: "Chapter", novelId: novel.id, novelSlug: novel.slug, novelTitle: novel.title,
      chapterId: chapterId(1), chapterTitle: "الفصل الأخير",
    }),
  },
  {
    expected: `/novel/${novel.slug}/chapter/${chapterId(2)}`,
    item: base(2, "CommentOnChapter", 20, {
      message: "نور علّق على فصلك «الفصل الثاني»", actionUrl: `/novel/${novel.slug}/chapter/${chapterId(2)}`,
      relatedEntityId: "c0000000-0000-4000-8000-000000000001", relatedEntityType: "Comment", chapterId: chapterId(2), chapterTitle: "الفصل الثاني",
    }),
  },
  {
    expected: `/novel/${novel.slug}/chapter/${chapterId(3)}`,
    item: base(3, "ReplyToComment", 45, {
      actorDisplayName: "سامي", message: "سامي ردّ على تعليقك", actionUrl: `/novel/${novel.slug}/chapter/${chapterId(3)}`,
      relatedEntityId: "c0000000-0000-4000-8000-000000000002", relatedEntityType: "Comment",
    }),
  },
  {
    expected: "/profile/layla-noor",
    item: base(4, "LikeOnComment", 90, {
      actorDisplayName: "ريم", message: "ريم أعجب بتعليقك", actionUrl: "/profile/layla-noor",
      relatedEntityId: "c0000000-0000-4000-8000-000000000003", relatedEntityType: "Comment", isRead: true,
    }),
  },
  {
    expected: "/profile/layla-noor",
    item: base(5, "CommentOnPost", 180, {
      message: "نور علّق على منشورك", actionUrl: "/profile/layla-noor", relatedEntityId: "c0000000-0000-4000-8000-000000000004", relatedEntityType: "Comment",
    }),
  },
  {
    expected: "/profile/layla-noor",
    item: base(6, "LikeOnPost", 60 * 26, {
      actorDisplayName: "ليلى", message: "ليلى أعجب بمنشورك", actionUrl: "/profile/layla-noor",
      relatedEntityId: "b0000000-0000-4000-8000-000000000001", relatedEntityType: "Post",
    }),
  },
  {
    expected: "/profile/noor_reads",
    item: base(7, "NewFollower", 60 * 30, { message: "نور بدأ بمتابعتك", actionUrl: "/profile/noor_reads", isRead: true }),
  },
  {
    expected: `/novel/${novel.slug}`,
    item: base(8, "ReviewOnNovel", 60 * 24 * 3, {
      actorDisplayName: "سارة", message: `سارة قيّم روايتك «${novel.title}»`, actionUrl: `/novel/${novel.slug}`,
      relatedEntityId: "d0000000-0000-4000-8000-000000000001", relatedEntityType: "Review", novelId: novel.id, novelSlug: novel.slug, novelTitle: novel.title,
    }),
  },
  {
    // A renamed novel: the link frozen in the notification has the old slug, novelSlug the current one.
    expected: `/novel/${renamedSlug}`,
    item: base(9, "LikeOnReview", 60 * 24 * 4, {
      actorDisplayName: "هند", message: `هند أعجب بتقييمك لرواية «${novel.title}»`, actionUrl: `/novel/${novel.slug}`,
      relatedEntityId: "d0000000-0000-4000-8000-000000000002", relatedEntityType: "Review", novelId: novel.id, novelSlug: renamedSlug, novelTitle: "اسم جديد",
      isRead: true,
    }),
  },
  {
    expected: `/reading-list/${LIST_ID}`,
    item: base(10, "ReadingListFollowed", 60 * 24 * 5, {
      message: "نور تابع قائمتك «روايات أحببتها»", actionUrl: `/reading-list/${LIST_ID}`,
      relatedEntityId: LIST_ID, relatedEntityType: "ReadingList", readingListName: "روايات أحببتها",
    }),
  },
  {
    expected: `/novel/${novel.slug}`,
    item: base(11, "GiftReceived", 60 * 24 * 12, {
      message: `نور أرسل وردة ×3 إلى روايتك «${novel.title}»`, actionUrl: `/novel/${novel.slug}`,
      relatedEntityId: novel.id, relatedEntityType: "Gift", novelId: novel.id, novelSlug: novel.slug, novelTitle: novel.title,
      giftId: "ec16dfde-71b8-4e23-8ff5-d1846cdf2036", giftNameAr: "وردة", giftCount: 3, giftTransactionId: GIFT_TRANSACTION_ID, giftMessage: GIFT_MESSAGE,
    }),
  },
  {
    expected: `/novel/${novel.slug}`,
    item: base(12, "PrivilegeSubscribed", 60 * 24 * 40, {
      actorDisplayName: "مازن", message: `مازن اشترك في الوصول المبكر لروايتك «${novel.title}»`, actionUrl: `/novel/${novel.slug}`,
      relatedEntityId: novel.id, relatedEntityType: "Privilege", novelId: novel.id, novelSlug: novel.slug, novelTitle: novel.title,
    }),
  },
  {
    // A like on a comment whose chapter or post the server couldn't find: its own fallback, the notifications page.
    expected: "/notifications",
    item: base(13, "LikeOnComment", 60 * 24 * 41, { actorDisplayName: "عمر", message: "عمر أعجب بتعليقك", actionUrl: "/notifications", isRead: true }),
  },
];

/** The 13 above, then 12 old read follows: 25 in all, two pages of 20. */
export const NOTIFICATIONS = [
  ...NOTIFICATION_TYPES.map((entry) => entry.item),
  ...Array.from({ length: 12 }, (_, index) =>
    // The last two came more than a year ago: their times are dates, in Arabic.
    base(100 + index, "NewFollower", 60 * 24 * (index >= 10 ? 380 + index * 20 : 70 + index * 9), {
      actorDisplayName: `قارئ ${index + 1}`,
      message: `قارئ ${index + 1} بدأ بمتابعتك`,
      actionUrl: `/profile/reader${index + 1}`,
      isRead: true,
    })
  ),
];

/** What a run serves and what it saw; `overrides` change it (fail: a set of endpoint names answered 503). */
export const memberState = (overrides = {}) => ({
  library: LIBRARY.map((item) => ({ ...item })),
  lists: structuredClone(LISTS),
  notifications: NOTIFICATIONS.map((item) => ({ ...item })),
  fail: new Set(),
  failNext: new Set(),
  refuse: new Set(),
  writes: [],
  requests: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const pageOf = (url, fallback) => {
  const number = Math.max(1, Number(url.searchParams.get("pageNumber") || url.searchParams.get("PageNumber")) || 1);
  const size = Math.max(1, Number(url.searchParams.get("pageSize") || url.searchParams.get("PageSize")) || fallback);
  return { number, size };
};

/** The fields of a multipart body, as the edit sheet sends them. */
const formFields = (body) =>
  Object.fromEntries([...String(body ?? "").matchAll(/name="([^"]+)"(?:; filename="[^"]*")?\r\n(?:[^\r]*\r\n)*?\r\n([^\r]*)\r\n/g)].map((m) => [m[1], m[2]]));

/** Serves the member pages' API from `state` (page.route over the visual harness); returns the state. */
export const memberApi = async (page, state = memberState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const write = (label) => state.writes.push(label);
    if (method === "GET" && /^\/api\/(library|readinglist|notifications)/.test(path)) state.requests.push(`${path}${url.search}`);
    let m;

    // The library.
    if (method === "GET" && path === "/api/library/reading-progress") {
      const { number, size } = pageOf(url, 20);
      if (state.fail.has("library") || (number > 1 && state.failNext.has("library"))) return json(route, {}, 503);
      const items = state.library.slice((number - 1) * size, number * size);
      return json(route, {
        items,
        totalPages: Math.ceil(state.library.length / size),
        totalItemsCount: state.library.length,
        itemsFrom: (number - 1) * size + 1,
        itemsTo: (number - 1) * size + items.length,
      });
    }
    // Her new-chapter notifications for one novel (#33): 204; refuse "notify" (500) or "notInLibrary" (404).
    if (method === "PATCH" && (m = path.match(/^\/api\/library\/novel\/([^/]+)$/))) {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      if (state.refuse.has("notInLibrary")) return json(route, { code: "NotInLibrary", message: "هذه الرواية ليست في مكتبتك." }, 404);
      if (state.refuse.has("notify")) return json(route, { code: "ServerError", message: "Server error" }, 500);
      state.library = state.library.map((item) => (item.novelId === m[1] ? { ...item, notifyNewChapters: body.notifyNewChapters } : item));
      return route.fulfill({ status: 204 });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/library\/novel\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      if (state.refuse.has("removeFromLibrary")) return json(route, { code: "ServerError", message: "حدث خطأ في الخادم." }, 500);
      state.library = state.library.filter((item) => item.novelId !== m[1]);
      return route.fulfill({ status: 204 });
    }

    // Reading lists.
    if ((m = path.match(/^\/api\/readinglist\/([0-9a-f-]{36})$/))) {
      const list = state.lists[m[1]];
      if (method === "GET") {
        if (state.fail.has("list")) return json(route, {}, 503);
        // As GetReadingListDetailQueryHandler: a private list is 403 to anyone but its owner.
        if (list && !list.isPublic && !list.isOwner) {
          return json(route, { code: "ReadingListPrivate", message: "هذه القائمة خاصة" }, 403);
        }
        return list ? json(route, list) : json(route, { code: "ReadingListNotFound", message: "القائمة غير موجودة" }, 404);
      }
      if (method === "PATCH") {
        const fields = formFields(request.postData());
        write(`PATCH ${path} ${JSON.stringify(fields)}`);
        if (state.refuse.has("update")) return json(route, { success: false, code: "DuplicateListName", message: "Duplicate" }, 400);
        if (fields.name !== undefined) list.name = fields.name;
        if (fields.description !== undefined) list.description = fields.description || null;
        if (fields.isPublic !== undefined) list.isPublic = fields.isPublic === "true";
        if (fields.removeCover === "true") list.coverImageUrl = null;
        return json(route, { success: true, message: "Reading list updated successfully" });
      }
      if (method === "DELETE") {
        write(`DELETE ${path}`);
        delete state.lists[m[1]];
        return route.fulfill({ status: 204 });
      }
    }
    if ((m = path.match(/^\/api\/readinglist\/([0-9a-f-]{36})\/(follow|unfollow)$/))) {
      write(`${method} ${path}`);
      const list = state.lists[m[1]];
      if (state.refuse.has("follow")) return json(route, { code: "ServerError", message: "Server error" }, 500);
      list.isFollowing = m[2] === "follow";
      list.followersCount += m[2] === "follow" ? 1 : -1;
      return route.fulfill({ status: 204 });
    }
    if ((m = path.match(/^\/api\/readinglist\/([0-9a-f-]{36})\/novels\/([0-9a-f-]{36})$/))) {
      write(`${method} ${path}`);
      if (method === "DELETE") {
        const list = state.lists[m[1]];
        if (list) {
          list.novels = list.novels.filter((item) => item.novelId !== m[2]);
          list.novelsCount = list.novels.length;
        }
        return route.fulfill({ status: 204 });
      }
      return json(route, { success: true, message: "Novel added to reading list successfully" });
    }

    // An id that can't be one: production answers 400 ValidationFailed (GET /api/readinglist/abc).
    if (method === "GET" && (m = path.match(/^\/api\/readinglist\/([^/]+)$/)) && !["my-lists", "followed"].includes(m[1])) {
      return json(route, { code: "ValidationFailed", message: "The value 'abc' is not valid." }, 400);
    }

    // Notifications.
    if (method === "GET" && path === "/api/notifications") {
      const { number, size } = pageOf(url, 20);
      if (state.fail.has("notifications") || (number > 1 && state.failNext.has("notifications"))) return json(route, {}, 503);
      const all = url.searchParams.get("unreadOnly") === "true" ? state.notifications.filter((item) => !item.isRead) : state.notifications;
      // `arrival`: a notification that comes in once page 1 was served, so page 2 (by offset) repeats page 1's last.
      if (number === 1 && state.arrival) {
        const arrival = state.arrival;
        state.arrival = null;
        const body = all.slice(0, size);
        state.notifications = [arrival, ...state.notifications];
        return json(route, {
          notifications: body,
          totalCount: all.length,
          unreadCount: all.filter((item) => !item.isRead).length,
          pageNumber: 1,
          pageSize: size,
          totalPages: Math.ceil(all.length / size),
        });
      }
      return json(route, {
        notifications: all.slice((number - 1) * size, number * size),
        totalCount: all.length,
        unreadCount: state.notifications.filter((item) => !item.isRead).length,
        pageNumber: number,
        pageSize: size,
        totalPages: Math.ceil(all.length / size),
      });
    }
    if (method === "GET" && path === "/api/notifications/unread-count") {
      return json(route, { unreadCount: state.notifications.filter((item) => !item.isRead).length });
    }
    if (method === "PATCH" && (m = path.match(/^\/api\/notifications\/([^/]+)\/read$/)) && m[1] !== "read-all") {
      write(`PATCH ${path}`);
      // `readDelay` (ms): the answer comes after the opened page has replaced the list.
      if (state.readDelay) await new Promise((resolve) => setTimeout(resolve, state.readDelay));
      if (state.refuse.has("read")) return json(route, { code: "ServerError", message: "Server error" }, 500);
      state.notifications = state.notifications.map((item) => (item.id === m[1] ? { ...item, isRead: true } : item));
      return route.fulfill({ status: 204 });
    }
    if (method === "PATCH" && path === "/api/notifications/read-all") {
      write(`PATCH ${path}`);
      if (state.refuse.has("readAll")) return json(route, { code: "ServerError", message: "Server error" }, 500);
      state.notifications = state.notifications.map((item) => ({ ...item, isRead: true }));
      return route.fulfill({ status: 204 });
    }
    return route.fallback();
  });
  return state;
};
