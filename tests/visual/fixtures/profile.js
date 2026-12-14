import { HOME_NOVELS } from "./home.js";
import { ME } from "./api.js";

// Phases 3B and 3C, the profile and its wallet (tests/visual/profile-wallet.spec.js): a member's profile
// (GET /api/User/{userName}), their posts and a post's discussion, their works, reading lists and follow lists, and the
// owner's wallet, shaped as the backend answers them (Sareed-novels-backend, read-only: UserController, PostController,
// CommentController, ReadingListController, WalletController and their DTOs; README #43, #52, #54, #61, «Wallet: what
// can be withdrawn»). Every write is answered here and recorded in state.writes; the visual harness refuses any other
// non-GET. `fail` names the GETs that answer 503, `delay` holds answers back (ms by name), `refuse` the refusals.

export const API = "https://api-sareed.runasp.net";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const id = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** The signed-in member (my-profile in fixtures/api.js): her own profile is /profile/layla-noor. */
export const OWNER = {
  ...ME,
  profileBanner: "https://images.test/banner-layla.jpg",
  twitterUrl: "https://x.com/layla_noor",
  discordUrl: "layla#2026",
  reviewsVisibility: "Everyone",
  commentsVisibility: "OnlyMe",
};

/** Ali: someone else, a reader without novels, with links; she doesn't follow him yet. */
export const OTHER = {
  id: "c1d2e3f4-0000-4000-8000-000000000001",
  displayName: "علي السالم",
  userName: "ali_salem",
  userBio: "قارئ نهم للروايات التاريخية.\nأكتب مراجعاتي هنا كل أسبوع.",
  createdAt: "2025-11-02T08:00:00",
  profilePhoto: null,
  profileBanner: null,
  reviewsCount: 12,
  commentsCount: 1250,
  libraryNovelsCount: 34,
  facebookUrl: "https://facebook.com/ali.salem",
  twitterUrl: "javascript:alert(1)",
  discordUrl: null,
  totalFollowing: 5,
  totalFollowers: 2,
  isFollowing: false,
  isBlockedByMe: false,
  reviewsHidden: true,
  commentsHidden: false,
};

/** Huda: someone she blocked (isBlockedByMe); the API lists none of her posts or lists for her. */
export const BLOCKED = {
  ...OTHER,
  id: "c1d2e3f4-0000-4000-8000-000000000002",
  displayName: "هدى",
  userName: "huda_blocked",
  userBio: null,
  facebookUrl: null,
  reviewsHidden: false,
  isBlockedByMe: true,
};

/** A member whose name changed: GET /api/User/ali-old answers with Ali under his current name. */
export const OLD_NAME = "ali-old";

/** A name nobody has: 404 UserNotFound. */
export const MISSING_NAME = "nobody-here";

const LONG_POST =
  "كتبت اليوم الفصل الأخير من «ظل الأمير الأخير»، وما زلت لا أصدّق أن الرحلة انتهت. شكرًا لكل من قرأ وعلّق وانتظر كل أسبوع.\n\n" +
  "سأعود قريبًا برواية جديدة عن مدينة الأبراج السبعة، وفيها شخصيات ستعرفونها من قبل. Thank you all!";

const author = { id: ME.id, userName: ME.userName, displayName: ME.displayName, profilePhoto: null };
const novelOf = (novel) => ({
  id: novel.id,
  title: novel.title,
  slug: novel.slug,
  coverImageUrl: novel.coverImageUrl,
  totalAverageScore: novel.totalAverageScore || 4.5,
  reviewCount: 12,
});

/** 25 posts of hers (three pages of 10): words, a picture, an attached novel, a liked one, one with only a picture. */
export const POSTS = Array.from({ length: 25 }, (_, index) => ({
  id: id("b0000000", index + 1),
  user: author,
  content:
    index === 0
      ? LONG_POST
      : index === 2
        ? ""
        : index === 1
          ? "أنصحكم بهذه الرواية، قرأتها في ليلة واحدة 🌙"
          : `منشور رقم ${index + 1}: أفكار عن الكتابة والقراءة.`,
  imageUrl: index === 2 || index === 4 ? `https://images.test/post-${index + 1}.jpg` : null,
  novel: index === 1 ? novelOf(HOME_NOVELS[2]) : null,
  createdAt: ago(index * 9 * HOUR + 20 * 60e3),
  likesCount: index === 0 ? 1250 : index % 3,
  commentsCount: index === 0 ? 3 : index % 2,
  isLikedByCurrentUser: index === 1,
  authorBlockedByMe: false,
}));

/** Someone's post that its author blocked her from (#52). */
export const UNAVAILABLE_POST_ID = id("b0000000", 900);
/** A post that was deleted. */
export const GONE_POST_ID = id("b0000000", 901);
/** A post by the member she blocked (huda_blocked): its link opens it with authorBlockedByMe (#52). */
export const BLOCKED_POST = {
  ...POSTS[3],
  id: id("b0000000", 902),
  user: { id: BLOCKED.id, userName: BLOCKED.userName, displayName: BLOCKED.displayName, profilePhoto: null },
  content: "منشور من حساب حظرته.",
};

const commentUser = (n) => ({ id: id("d0000000", n), userName: `reader${n}`, displayName: `قارئ ${n}`, profilePhoto: null });

/** The first post's discussion: three comments, the first with two replies; one is hers. */
export const COMMENTS = [
  {
    id: id("c0000000", 1),
    user: commentUser(1),
    content: "مبروك! كانت رحلة جميلة، أنتظر الرواية الجديدة.",
    attachedImageUrl: null,
    likesCount: 4,
    isLikedByCurrentUser: false,
    createdAt: ago(2 * HOUR),
    totalRepliesCount: 2,
    hasMoreReplies: false,
  },
  {
    id: id("c0000000", 2),
    user: author,
    content: "شكرًا لكم جميعًا ❤️",
    attachedImageUrl: null,
    likesCount: 2,
    isLikedByCurrentUser: false,
    createdAt: ago(HOUR),
    totalRepliesCount: 0,
    hasMoreReplies: false,
  },
  {
    id: id("c0000000", 3),
    user: commentUser(3),
    content: "Amazing work!",
    attachedImageUrl: null,
    likesCount: 0,
    isLikedByCurrentUser: false,
    createdAt: ago(30 * 60e3),
    totalRepliesCount: 0,
    hasMoreReplies: false,
  },
];
const REPLIES = [
  { ...COMMENTS[2], id: id("c0000000", 11), user: commentUser(4), content: "وأنا أيضًا!", totalRepliesCount: 0 },
  { ...COMMENTS[2], id: id("c0000000", 12), user: author, content: "قريبًا جدًا 🙂", totalRepliesCount: 0 },
];

/** Her works in the studio's list: two published and a hidden draft. */
export const MY_WORKS = [
  ...HOME_NOVELS.slice(0, 2).map((novel) => ({ ...novel, isDraft: false, status: novel.status || "Ongoing" })),
  { ...HOME_NOVELS[8], isDraft: true, status: "Ongoing", title: "مسودة: مدينة الأبراج السبعة" },
];

const listOf = (n, overrides = {}) => ({
  id: id("7a1c2e3f", n),
  name: `قائمة ${n}`,
  description: null,
  coverImageUrl: null,
  isPublic: true,
  novelsCount: 3 + n,
  followersCount: n * 3,
  updatedAt: ago(n * DAY),
  previewNovels: HOME_NOVELS.slice(n % 5, (n % 5) + 3).map((novel) => ({
    novelId: novel.id,
    slug: novel.slug,
    coverImageUrl: novel.coverImageUrl,
    title: novel.title,
  })),
  isOwner: true,
  isFollowing: false,
  ...overrides,
});

/** Her lists (14: two pages of 12), the first public with a picture, the second private and empty. */
export const MY_LISTS = Array.from({ length: 14 }, (_, index) =>
  listOf(index + 1, {
    name: ["روايات أحببتها", "للقراءة لاحقًا"][index] ?? `قائمة ${index + 1}`,
    coverImageUrl: index === 0 ? "https://images.test/list-1.jpg" : null,
    isPublic: index !== 1,
    novelsCount: index === 1 ? 0 : 3 + index,
    previewNovels: index === 1 ? [] : listOf(index + 1).previewNovels,
  })
);
export const FOLLOWED_LISTS = [listOf(30, { name: "أفضل الفانتازيا العربية", isOwner: false, isFollowing: true, followersCount: 1250 })];
export const OTHER_LISTS = [listOf(40, { name: "روايات تاريخية", isOwner: false }), listOf(41, { name: "Fantasy picks", isOwner: false })];

/** 23 followers (two pages of 20); 2 people followed. */
export const FOLLOWERS = Array.from({ length: 23 }, (_, index) => ({
  userId: index === 3 ? ME.id : id("e0000000", index + 1),
  userName: index === 3 ? ME.userName : index === 1 ? "a-very-long-user-name-indeed" : `follower${index + 1}`,
  displayName: index === 3 ? ME.displayName : index === 1 ? "متابع باسم طويل جدًا لا يتسع له السطر الواحد" : `متابع ${index + 1}`,
  profilePhoto: null,
  isFollowing: index % 4 === 0,
}));
export const FOLLOWING = FOLLOWERS.slice(5, 7);

// ---------------------------------------------------------------------------------------------------------------------
// The wallet.

export const WALLET = {
  currentBalance: 6500,
  totalRecharged: 5000,
  totalWithdrawn: 1000,
  totalSpent: 750,
  totalEarned: 3250,
  withdrawable: 2500,
  pendingEarnings: 750,
  nextReleaseAt: "2026-12-30T10:00:00Z",
};

const tx = (n, type, amount, extra = {}) => ({
  id: id("f0000000", n),
  type,
  amount,
  balanceAfter: 6500,
  description: "",
  createdAt: ago(n * 2 * DAY),
  novelId: null,
  novelSlug: null,
  novelTitle: null,
  giftId: null,
  giftCount: null,
  giftNameAr: null,
  ...extra,
});

/** 25 movements (two pages of 20): one of each kind first. */
export const TRANSACTIONS = [
  tx(1, "GiftReceived", 150, { novelId: HOME_NOVELS[0].id, novelSlug: HOME_NOVELS[0].slug, novelTitle: HOME_NOVELS[0].title, giftId: id("a0000000", 1), giftCount: 3, giftNameAr: "وردة" }),
  tx(2, "GiftSent", -50, { novelId: HOME_NOVELS[3].id, novelSlug: HOME_NOVELS[3].slug, novelTitle: HOME_NOVELS[3].title, giftId: id("a0000000", 2), giftCount: 1, giftNameAr: "قهوة" }),
  tx(3, "RechargeApproved", 5000, { description: "شحن 5000 نقطة عبر فودافون كاش" }),
  tx(4, "PrivilegeRevenue", 300, { novelId: HOME_NOVELS[0].id, novelSlug: HOME_NOVELS[0].slug, novelTitle: HOME_NOVELS[0].title }),
  tx(5, "PrivilegeSubscription", -700, { novelId: HOME_NOVELS[5].id, novelSlug: null, novelTitle: "رواية محذوفة" }),
  tx(6, "WithdrawalApproved", -1000, { description: "سحب 1000 نقطة" }),
  tx(7, "EarningReversed", -500, { description: "أُلغيت أرباح 500 نقطة لأن عملية الشراء التي جاءت منها استُرد مبلغها" }),
  tx(8, "PlayPurchase", 1200),
  tx(9, "Recharge", 500, { description: "Recharge of 500 points" }),
  ...Array.from({ length: 16 }, (_, index) => tx(10 + index, "GiftReceived", 10 + index, { giftId: id("a0000000", 10 + index), giftCount: 1, giftNameAr: "نجمة" })),
];

const request = (n, status, extra = {}) => ({
  id: id(`a1b2c${String(n).padStart(3, "0")}`, n),
  pointsRequested: 5000,
  baseAmountEGP: 500,
  taxDeducted: 50,
  netAmountEGP: 450,
  withdrawalMethod: "InstaPay",
  paymentDetails: "01000000000",
  status,
  requestedAt: ago(n * 3 * DAY),
  processedAt: status === "Pending" ? null : ago(n * 3 * DAY - DAY),
  rejectionReason: null,
  cancelledByOwner: false,
  ...extra,
});

/** Her withdrawals: pending, approved, refused with a reason, and cancelled by her (#27). */
export const WITHDRAWALS = [
  request(1, "Pending"),
  request(2, "Approved", { pointsRequested: 1000, netAmountEGP: 90, withdrawalMethod: "VodafoneCash" }),
  request(3, "Rejected", { rejectionReason: "رقم المحفظة غير صحيح، أرسل طلبًا جديدًا ببيانات صحيحة.", pointsRequested: 2000, netAmountEGP: 180 }),
  request(4, "Rejected", { rejectionReason: "ألغاه صاحب الطلب", cancelledByOwner: true, pointsRequested: 1500, netAmountEGP: 135, withdrawalMethod: "PayPal" }),
];

/** Her top-ups: pending and approved. */
export const RECHARGES = [
  {
    id: id("r0000000", 1),
    pointsRequested: 2000,
    baseAmountEGP: 200,
    transactionFee: 20,
    totalAmountEGP: 220,
    paymentMethod: "VodafoneCash",
    paymentProofUrl: "https://images.test/proof-1.png",
    status: "Pending",
    requestedAt: ago(DAY),
    processedAt: null,
    rejectionReason: null,
  },
  {
    id: id("r0000000", 2),
    pointsRequested: 5000,
    baseAmountEGP: 500,
    transactionFee: 50,
    totalAmountEGP: 550,
    paymentMethod: "InstaPay",
    paymentProofUrl: "https://images.test/proof-2.png",
    status: "Approved",
    requestedAt: ago(10 * DAY),
    processedAt: ago(9 * DAY),
    rejectionReason: null,
  },
];

// ---------------------------------------------------------------------------------------------------------------------

/** What a run serves and what it saw; `overrides` change it. */
export const profileState = (overrides = {}) => ({
  me: { ...OWNER },
  users: { [OWNER.userName]: { ...OWNER, isFollowing: false, isBlockedByMe: false, reviewsHidden: false, commentsHidden: false }, [OTHER.userName]: { ...OTHER }, [BLOCKED.userName]: { ...BLOCKED } },
  posts: { [OWNER.id]: POSTS.map((post) => ({ ...post })), [OTHER.id]: [], [BLOCKED.id]: [{ ...BLOCKED_POST }] },
  comments: COMMENTS.map((comment) => ({ ...comment })),
  works: { [OTHER.id]: [], [BLOCKED.id]: [] },
  myWorks: MY_WORKS.map((work) => ({ ...work })),
  myLists: MY_LISTS.map((list) => ({ ...list })),
  followedLists: FOLLOWED_LISTS.map((list) => ({ ...list })),
  userLists: { [OWNER.userName]: MY_LISTS.filter((list) => list.isPublic), [OTHER.userName]: OTHER_LISTS, [BLOCKED.userName]: [] },
  followers: FOLLOWERS.map((user) => ({ ...user })),
  following: FOLLOWING.map((user) => ({ ...user })),
  wallet: { ...WALLET },
  transactions: TRANSACTIONS.map((item) => ({ ...item })),
  withdrawals: WITHDRAWALS.map((item) => ({ ...item })),
  recharges: RECHARGES.map((item) => ({ ...item })),
  fail: new Set(),
  failNext: new Set(),
  refuse: new Set(),
  delay: {},
  writes: [],
  requests: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const pageOf = (url, fallback) => ({
  number: Math.max(1, Number(url.searchParams.get("pageNumber") || url.searchParams.get("PageNumber")) || 1),
  size: Math.max(1, Number(url.searchParams.get("pageSize") || url.searchParams.get("PageSize")) || fallback),
});

const paged = (all, { number, size }) => {
  const items = all.slice((number - 1) * size, number * size);
  return {
    items,
    totalPages: Math.ceil(all.length / size),
    totalItemsCount: all.length,
    itemsFrom: (number - 1) * size + 1,
    itemsTo: (number - 1) * size + items.length,
  };
};

const NOT_FOUND = { code: "UserNotFound", message: "المستخدم غير موجود" };

/** Serves the profile's API from `state` (page.route over the visual harness); returns the state. */
export const profileApi = async (page, state = profileState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const write = (label) => state.writes.push(label);
    const wait = async (name) => {
      if (state.delay[name]) await new Promise((resolve) => setTimeout(resolve, state.delay[name]));
    };
    const failing = (name, number = 1) => state.fail.has(name) || (number > 1 && state.failNext.has(name));
    if (method === "GET") state.requests.push(`${path}${url.search}`);
    let m;

    if (method === "GET" && path === "/api/User/my-profile") return json(route, state.me);
    if (method === "GET" && path === "/api/app/config") {
      return json(route, { gifts: { messageMaxLength: 200 }, posts: { contentMaxLength: 5000, imageMaxBytes: 5242880, imageTypes: ["image/jpeg", "image/png", "image/webp"] } });
    }

    // The profile.
    if (method === "GET" && (m = path.match(/^\/api\/User\/(followers-list|following-list)\/([^/]+)$/))) {
      const all = m[1] === "followers-list" ? state.followers : state.following;
      if (failing("follows")) return json(route, {}, 503);
      return json(route, paged(all, pageOf(url, 20)));
    }
    if (method === "GET" && (m = path.match(/^\/api\/User\/([^/]+)$/)) && !["blocked", "username-available"].includes(m[1])) {
      await wait("profile");
      if (failing("profile")) return json(route, {}, 503);
      const name = m[1].toLowerCase();
      if (name === OLD_NAME) return json(route, state.users[OTHER.userName]);
      const user = Object.values(state.users).find((entry) => entry.userName.toLowerCase() === name);
      return user ? json(route, user) : json(route, NOT_FOUND, 404);
    }
    if (path === "/api/User/follow" && method === "POST") {
      write(`POST ${path} ${request.postData()}`);
      if (state.refuse.has("follow")) return json(route, { code: "Blocked", message: "لا يمكنك متابعة هذا المستخدم." }, 403);
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/User/unfollow" && method === "DELETE") {
      write(`DELETE ${path} ${request.postData()}`);
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/User/block" && method === "POST") {
      const { userId } = request.postDataJSON();
      write(`POST ${path} ${userId}`);
      for (const user of Object.values(state.users)) if (user.id === userId) user.isBlockedByMe = true;
      return json(route, { success: true, message: "تم الحظر" });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/User\/block\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      for (const user of Object.values(state.users)) if (user.id === m[1]) user.isBlockedByMe = false;
      return json(route, { success: true, message: "تم إلغاء الحظر" });
    }

    // Posts.
    if (method === "GET" && (m = path.match(/^\/api\/posts\/user\/([^/]+)$/))) {
      const { number, size } = pageOf(url, 10);
      await wait("posts");
      if (failing("posts", number)) return json(route, {}, 503);
      const viewerBlocked = Object.values(state.users).some((user) => user.id === m[1] && user.isBlockedByMe);
      return json(route, paged(viewerBlocked ? [] : state.posts[m[1]] ?? [], { number, size }));
    }
    if (method === "GET" && (m = path.match(/^\/api\/posts\/([^/]+)$/))) {
      if (m[1] === UNAVAILABLE_POST_ID) return json(route, { code: "PostUnavailable", message: "هذا المنشور غير متاح" }, 404);
      const post = Object.values(state.posts).flat().find((item) => item.id === m[1]);
      if (!post) return json(route, { code: "PostNotFound", message: "هذا المنشور لم يعد موجودًا" }, 404);
      // #52: the post says when she blocked its author.
      const authorBlockedByMe = Object.values(state.users).some((user) => user.id === post.user?.id && user.isBlockedByMe);
      return json(route, { ...post, authorBlockedByMe });
    }
    if (path === "/api/posts" && method === "POST") {
      write(`POST ${path}`);
      await wait("createPost");
      const created = { ...POSTS[3], id: id("b0000000", 777), content: "منشور جديد", createdAt: new Date().toISOString(), likesCount: 0, commentsCount: 0 };
      state.posts[OWNER.id] = [created, ...state.posts[OWNER.id]];
      return json(route, { success: true, message: "نُشر منشورك", post: created });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/posts\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      state.posts[OWNER.id] = state.posts[OWNER.id].filter((post) => post.id !== m[1]);
      return route.fulfill({ status: 204 });
    }
    if ((m = path.match(/^\/api\/posts\/([^/]+)\/(like|unlike)$/))) {
      write(`${method} ${path}`);
      if (state.refuse.has("like")) return json(route, { code: "Blocked", message: "لا يمكنك التفاعل مع هذا المستخدم." }, 403);
      for (const post of Object.values(state.posts).flat()) {
        if (post.id !== m[1]) continue;
        post.isLikedByCurrentUser = m[2] === "like";
        post.likesCount += m[2] === "like" ? 1 : -1;
      }
      return route.fulfill({ status: 204 });
    }

    // A post's discussion.
    if (method === "GET" && (m = path.match(/^\/api\/comment\/post\/([^/]+)$/))) {
      if (failing("comments")) return json(route, {}, 503);
      const all = m[1] === POSTS[0].id ? state.comments : [];
      return json(route, paged(all, pageOf(url, 20)));
    }
    if (method === "GET" && (m = path.match(/^\/api\/comment\/chapter\/comments\/([^/]+)$/))) {
      return json(route, paged(m[1] === COMMENTS[0].id ? REPLIES : [], pageOf(url, 20)));
    }
    if (method === "POST" && (m = path.match(/^\/api\/comment\/post\/([^/]+)$/))) {
      write(`POST ${path}`);
      if (state.refuse.has("comment")) {
        return json(route, { code: "Blocked", message: "ألغِ حظر هذا المستخدم أولاً لتتمكن من التعليق على منشوراته" }, 403);
      }
      state.comments = [{ ...COMMENTS[1], id: id("c0000000", 99), content: "تعليق جديد", createdAt: new Date().toISOString() }, ...state.comments];
      return json(route, { success: true });
    }
    if ((m = path.match(/^\/api\/comment\/([^/]+)\/(like|unlike)$/))) {
      write(`${method} ${path}`);
      return route.fulfill({ status: 204 });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/comment\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      state.comments = state.comments.filter((comment) => comment.id !== m[1]);
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/reports" && method === "POST") {
      write(`POST ${path} ${request.postData()}`);
      return json(route, { id: id("90000000", 1) }, 201);
    }

    // Works.
    if (method === "GET" && path === "/api/myworks") {
      const { number, size } = pageOf(url, 12);
      if (failing("works")) return json(route, {}, 503);
      return json(route, paged(state.myWorks, { number, size }));
    }
    if (method === "GET" && (m = path.match(/^\/api\/myworks\/user\/([^/]+)$/)) && state.works[m[1]]) {
      if (failing("works")) return json(route, {}, 503);
      return json(route, paged(state.works[m[1]], pageOf(url, 12)));
    }

    // Reading lists.
    if (method === "GET" && path === "/api/readinglist/my-lists") {
      if (failing("lists")) return json(route, {}, 503);
      return json(route, paged(state.myLists, pageOf(url, 12)));
    }
    if (method === "GET" && path === "/api/readinglist/followed") return json(route, paged(state.followedLists, pageOf(url, 12)));
    if (method === "GET" && (m = path.match(/^\/api\/readinglist\/user\/([^/]+)$/))) {
      if (failing("lists")) return json(route, {}, 503);
      const user = state.users[m[1]];
      return json(route, paged(user?.isBlockedByMe ? [] : state.userLists[m[1]] ?? [], pageOf(url, 12)));
    }
    if (path === "/api/readinglist" && method === "POST") {
      write(`POST ${path}`);
      const created = listOf(99, { name: "قائمة جديدة", previewNovels: [], novelsCount: 0 });
      state.myLists = [created, ...state.myLists];
      return json(route, { success: true, message: "Reading list created", readingList: created });
    }

    // The wallet.
    if (method === "GET" && path === "/api/wallet") {
      await wait("wallet");
      if (failing("wallet")) return json(route, {}, 503);
      return json(route, state.wallet);
    }
    if (method === "GET" && path === "/api/wallet/transactions") {
      const { number, size } = pageOf(url, 20);
      if (failing("transactions", number)) return json(route, {}, 503);
      return json(route, { transactions: state.transactions.slice((number - 1) * size, number * size), totalCount: state.transactions.length });
    }
    if (method === "GET" && (m = path.match(/^\/api\/wallet\/(withdraw|recharge)$/))) {
      const { number, size } = pageOf(url, 10);
      const status = url.searchParams.get("status");
      const all = (m[1] === "withdraw" ? state.withdrawals : state.recharges).filter((item) => !status || item.status === status);
      return json(route, { requests: all.slice((number - 1) * size, number * size), totalCount: all.length });
    }
    if (path === "/api/wallet/recharge" && method === "POST") {
      const body = request.postDataBuffer()?.toString("latin1") ?? "";
      write(`POST ${path} ${["PointsRequested", "PaymentMethod", "PaymentProof"].filter((field) => body.includes(`name="${field}"`)).join(",")}`);
      await wait("recharge");
      if (state.refuse.has("recharge")) return json(route, { success: false, code: "UploadFailed", message: "تعذّر رفع إثبات الدفع. حاول مرة أخرى." }, 400);
      return json(route, { success: true, message: "أُرسل طلب الشحن، والمبلغ الإجمالي 220 جنيه. تتم مراجعة الطلب خلال 12 إلى 24 ساعة." });
    }
    if (path === "/api/wallet/withdraw" && method === "POST") {
      write(`POST ${path} ${request.postData()}`);
      await wait("withdraw");
      if (state.refuse.has("withdraw")) {
        return json(route, { success: false, code: "InsufficientWithdrawableBalance", message: "يمكنك سحب 2500 نقطة فقط الآن." }, 400);
      }
      return json(route, { success: true, message: "أُرسل طلب السحب. ستستلم 180 جنيه بعد اقتطاع قدره 20 جنيه. تتم مراجعة الطلب خلال 12 إلى 24 ساعة." });
    }
    if (method === "DELETE" && (m = path.match(/^\/api\/wallet\/withdraw\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      state.withdrawals = state.withdrawals.map((item) =>
        item.id === m[1] ? { ...item, status: "Rejected", rejectionReason: "ألغاه صاحب الطلب", cancelledByOwner: true } : item
      );
      return route.fulfill({ status: 204 });
    }

    return route.fallback();
  });
  return state;
};
