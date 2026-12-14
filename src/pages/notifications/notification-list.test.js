import { test } from "node:test";
import assert from "node:assert/strict";
import { groupNotifications, groupOf, monthHeading, notificationHref, splitActor, uniqueNotifications } from "./notification-list.js";

const SLUG = "7a1c0-ظل-الأمير";
const NEW_SLUG = "7a1c0-ظل-الأمير-الأخير";
const CHAPTER = "8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f6";

test("the link is the server's actionUrl for every type that has no novel slug", () => {
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: "/profile/noor_reads" }), "/profile/noor_reads");
  assert.equal(notificationHref({ type: "CommentOnPost", actionUrl: "/profile/author1" }), "/profile/author1");
  assert.equal(
    notificationHref({ type: "CommentOnChapter", actionUrl: `/novel/${SLUG}/chapter/${CHAPTER}`, novelSlug: null }),
    `/novel/${SLUG}/chapter/${CHAPTER}`
  );
  assert.equal(
    notificationHref({ type: "ReadingListFollowed", actionUrl: "/reading-list/7a1c2e3f-0000-4000-8000-000000000001" }),
    "/reading-list/7a1c2e3f-0000-4000-8000-000000000001"
  );
  // The server's fallback for a comment whose chapter or post it couldn't find.
  assert.equal(notificationHref({ type: "LikeOnComment", actionUrl: "/notifications" }), "/notifications");
});

test("the same slug keeps the link exactly; a renamed novel gets its current slug, same path after it", () => {
  assert.equal(notificationHref({ type: "GiftReceived", actionUrl: `/novel/${SLUG}`, novelSlug: SLUG }), `/novel/${SLUG}`);
  // Percent-encoded in the link, raw in novelSlug: still the same slug.
  const encoded = `/novel/${encodeURIComponent(SLUG)}`;
  assert.equal(notificationHref({ type: "ReviewOnNovel", actionUrl: encoded, novelSlug: SLUG }), encoded);
  assert.equal(notificationHref({ type: "PrivilegeSubscribed", actionUrl: `/novel/${SLUG}`, novelSlug: NEW_SLUG }), `/novel/${NEW_SLUG}`);
  assert.equal(
    notificationHref({ type: "NewChapterInLibrary", actionUrl: `/novel/${SLUG}/chapter/${CHAPTER}`, novelSlug: NEW_SLUG }),
    `/novel/${NEW_SLUG}/chapter/${CHAPTER}`
  );
});

test("a missing or outside link opens the notifications page", () => {
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: null }), "/notifications");
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: "https://example.com/x" }), "/notifications");
  assert.equal(notificationHref(null), "/notifications");
});

test("a link that would leave the site («//host», «/\\host») opens the notifications page instead", () => {
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: "//evil.example/phish" }), "/notifications");
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: "/\\evil.example/phish" }), "/notifications");
  assert.equal(notificationHref({ type: "NewFollower", actionUrl: "/profile/noor_reads" }), "/profile/noor_reads");
});

test("a notification pushed from page 1 onto page 2 is listed once, at its first place", () => {
  const n = (id) => ({ id, message: id });
  const pages = [{ notifications: [n("a"), n("b"), n("c")] }, { notifications: [n("c"), n("d")] }, null, { notifications: null }];
  assert.deepEqual(uniqueNotifications(pages).map((item) => item.id), ["a", "b", "c", "d"]);
  assert.deepEqual(uniqueNotifications(undefined), []);
});

test("the actor's name is split off when the sentence starts with it", () => {
  assert.deepEqual(splitActor({ actorDisplayName: "نور", message: "نور بدأ بمتابعتك" }), { name: "نور", rest: " بدأ بمتابعتك" });
  assert.deepEqual(splitActor({ actorDisplayName: "ظل الأمير", message: "فصل جديد في «ظل الأمير»: البداية" }), {
    name: null,
    rest: "فصل جديد في «ظل الأمير»: البداية",
  });
  assert.deepEqual(splitActor({ actorDisplayName: "", message: "رسالة" }), { name: null, rest: "رسالة" });
  assert.deepEqual(splitActor({ actorDisplayName: "نور", message: "نور" }), { name: null, rest: "نور" });
});

// A fixed "now": Monday 14 December 2026, 15:00 local time.
const NOW = new Date(2026, 11, 14, 15, 0, 0).getTime();
const local = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString();

test("dates fall in today, yesterday, the last 7 days, then months", () => {
  assert.equal(groupOf(local(2026, 12, 14, 0), NOW), "today");
  assert.equal(groupOf(local(2026, 12, 14, 14), NOW), "today");
  assert.equal(groupOf(local(2026, 12, 13, 23), NOW), "yesterday");
  assert.equal(groupOf(local(2026, 12, 13, 0), NOW), "yesterday");
  assert.equal(groupOf(local(2026, 12, 12), NOW), "week");
  assert.equal(groupOf(local(2026, 12, 8), NOW), "week");
  assert.equal(groupOf(local(2026, 12, 7), NOW), "2026-12");
  assert.equal(groupOf(local(2026, 11, 30), NOW), "2026-11");
  assert.equal(groupOf(local(2025, 12, 31), NOW), "2025-12");
  // The API's UTC dates without the "Z" are UTC, not local time.
  const utc = new Date(NOW - 60 * 1000).toISOString().replace("Z", "");
  assert.equal(groupOf(utc, NOW), "today");
  // A date in the future (clock skew) is today; nonsense is today too rather than a broken group.
  assert.equal(groupOf(new Date(NOW + 3600e3).toISOString(), NOW), "today");
  assert.equal(groupOf("not a date", NOW), "today");
});

test("month headings are the month and the year, in Western digits", () => {
  assert.equal(monthHeading("2026-11"), "نوفمبر 2026");
  assert.equal(monthHeading("2025-01"), "يناير 2025");
});

test("the list is grouped in its order, each group once", () => {
  const items = [
    { id: 1, createdAt: local(2026, 12, 14) },
    { id: 2, createdAt: local(2026, 12, 14, 9) },
    { id: 3, createdAt: local(2026, 12, 13) },
    { id: 4, createdAt: local(2026, 12, 10) },
    { id: 5, createdAt: local(2026, 11, 2) },
    { id: 6, createdAt: local(2026, 12, 14, 1) }, // out of order: joins today
    null,
  ];
  assert.deepEqual(
    groupNotifications(items, NOW).map((group) => [group.key, group.items.map((item) => item.id)]),
    [
      ["today", [1, 2, 6]],
      ["yesterday", [3]],
      ["week", [4]],
      ["2026-11", [5]],
    ]
  );
  assert.deepEqual(groupNotifications(undefined, NOW), []);
});
