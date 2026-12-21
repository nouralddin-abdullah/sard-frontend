// Unit tests for the profile page's logic (profile-state.js): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TAB,
  currentTab,
  displayNameOf,
  profileMeta,
  profileView,
  tabHref,
  tabsFor,
  webAddress,
} from "./profile-state.js";

const LAYLA = {
  id: "5b7e9c1a-3d2f-4e8a-9b6c-1a2b3c4d5e6f",
  displayName: "ليلى نور",
  userName: "layla-noor",
  userBio: "أكتب الفانتازيا العربية منذ عشر سنوات.",
};

test("the tabs: four on her own profile, the wallet left out on anyone else's", () => {
  assert.deepEqual(tabsFor(true), ["about-me", "my-works", "reading-lists", "points"]);
  assert.deepEqual(tabsFor(false), ["about-me", "my-works", "reading-lists"]);
});

test("?tab= picks a tab this viewer has, else the posts", () => {
  assert.equal(currentTab("my-works", false), "my-works");
  assert.equal(currentTab("reading-lists", true), "reading-lists");
  assert.equal(currentTab("points", true), "points");
  // A visitor's ?tab=points, an unknown or missing tab: the default.
  assert.equal(currentTab("points", false), DEFAULT_TAB);
  assert.equal(currentTab("badges", true), DEFAULT_TAB);
  assert.equal(currentTab(null, true), DEFAULT_TAB);
});

test("tab links keep the old URLs: no ?tab for the default, the user name encoded", () => {
  assert.equal(tabHref("layla-noor", "about-me"), "/profile/layla-noor");
  assert.equal(tabHref("layla-noor", "points"), "/profile/layla-noor?tab=points");
  assert.equal(tabHref("a b", "my-works"), "/profile/a%20b?tab=my-works");
});

test("the name shown: the display name, else the user name, else the name in the address", () => {
  assert.equal(displayNameOf(LAYLA), "ليلى نور");
  assert.equal(displayNameOf({ ...LAYLA, displayName: "  " }), "layla-noor");
  assert.equal(displayNameOf(undefined, "someone"), "someone");
});

test("the page's state: a profile, loading, not found (404, 400), or a failure to retry", () => {
  assert.equal(profileView({ user: LAYLA, pending: false, error: null }), "ready");
  // A profile on screen stays when a refetch fails.
  assert.equal(profileView({ user: LAYLA, pending: false, error: { status: 500 } }), "ready");
  assert.equal(profileView({ user: undefined, pending: true, error: null }), "loading");
  assert.equal(profileView({ user: undefined, pending: false, error: { status: 404 } }), "missing");
  assert.equal(profileView({ user: undefined, pending: false, error: { status: 400 } }), "missing");
  assert.equal(profileView({ user: undefined, pending: false, error: { status: 503 } }), "failed");
  assert.equal(profileView({ user: undefined, pending: false, error: new Error("offline") }), "failed");
});

test("head tags: an author with a public novel is «روايات …», indexable, canonical under the current name", () => {
  const meta = profileMeta({ user: LAYLA, username: "layla-noor", pending: false, publicNovelCount: 2 });
  assert.deepEqual({ ...meta, jsonLd: undefined }, {
    title: "روايات ليلى نور | سرد",
    description: LAYLA.userBio,
    path: "/profile/layla-noor",
    robots: undefined,
    jsonLd: undefined,
  });
});

test("head tags: as the SEO worker's profile, ProfilePage and the trail once the novels are known", () => {
  const user = { ...LAYLA, totalFollowers: 86, createdAt: "2026-05-30T09:41:27.33", profilePhoto: "https://cdn.test/p.webp" };
  const meta = profileMeta({ user, username: "layla-noor", pending: false, publicNovelCount: 2 });
  const [page, trail] = meta.jsonLd;
  assert.equal(page["@type"], "ProfilePage");
  assert.equal(page.url, "https://www.sardnovels.com/profile/layla-noor");
  assert.equal(page.name, "روايات ليلى نور | سرد");
  assert.equal(page.dateCreated, "2026-05-30T09:41:27.330Z");
  assert.equal(page.mainEntity.name, "ليلى نور");
  assert.equal(page.mainEntity.alternateName, "@layla-noor");
  assert.equal(page.mainEntity.image, "https://cdn.test/p.webp");
  assert.equal(page.mainEntity.interactionStatistic.userInteractionCount, 86);
  assert.equal(page.mainEntity.agentInteractionStatistic.userInteractionCount, 2);
  assert.deepEqual(trail.itemListElement.map((item) => item.item), ["https://www.sardnovels.com/", page.url]);
  // Not while the novels are unknown (her own profile doesn't ask).
  assert.equal(profileMeta({ user, username: "layla-noor", pending: false, publicNovelCount: undefined }).jsonLd, undefined);
});

test("head tags: an author without a bio is described by their novels, as the worker does", () => {
  const meta = profileMeta({
    user: { ...LAYLA, userBio: "  " },
    username: "layla-noor",
    pending: false,
    publicNovelCount: 2,
    publicNovels: [{ title: "ظل الأمير الأخير" }, { title: "مسودة", isDraft: true }, { title: "أسطورة الوادي المنسي" }],
  });
  assert.equal(meta.description, "ليلى نور على سرد: ظل الأمير الأخير، أسطورة الوادي المنسي");
});

test("head tags: a member without a public novel is noindex, follow once known; not before", () => {
  const known = profileMeta({ user: { ...LAYLA, userBio: null }, username: "layla-noor", pending: false, publicNovelCount: 0 });
  assert.equal(known.title, "ليلى نور | سرد");
  assert.equal(known.description, "ليلى نور (@layla-noor) على سرد، منصة القراءة والكتابة العربية.");
  assert.equal(known.robots, "noindex, follow");
  assert.equal(known.jsonLd[0].mainEntity.agentInteractionStatistic.userInteractionCount, 0);
  const unknown = profileMeta({ user: LAYLA, username: "layla-noor", pending: false, publicNovelCount: undefined });
  assert.equal(unknown.robots, undefined);
  assert.equal(unknown.title, "ليلى نور | سرد");
});

test("head tags (SEO S5): an author whose novels have no chapter yet and who says nothing is noindex, as the worker", () => {
  const unread = [{ title: "ظل الأمير الأخير", chapterCount: 0 }];
  const quiet = profileMeta({ user: { ...LAYLA, userBio: "١٢ يوم" }, username: "layla-noor", pending: false, publicNovelCount: 1, publicNovels: unread });
  assert.equal(quiet.title, "روايات ليلى نور | سرد");
  assert.equal(quiet.robots, "noindex, follow");
  // A throwaway bio gives way to the novels.
  assert.equal(quiet.description, "ليلى نور على سرد: ظل الأمير الأخير");
  // A bio that says something (20 letters or more) keeps the page indexable, and is its description.
  const userBio = `${LAYLA.userBio} أحبّ الصحراء والأساطير القديمة.`;
  const told = profileMeta({ user: { ...LAYLA, userBio }, username: "layla-noor", pending: false, publicNovelCount: 1, publicNovels: unread });
  assert.equal(told.robots, undefined);
  assert.equal(told.description, userBio);
  // One novel with a chapter is enough.
  const read = profileMeta({
    user: { ...LAYLA, userBio: "" },
    username: "layla-noor",
    pending: false,
    publicNovelCount: 2,
    publicNovels: [...unread, { title: "أسطورة الوادي المنسي ( مكتملة )", chapterCount: 4 }],
  });
  assert.equal(read.robots, undefined);
  assert.equal(read.description, "ليلى نور على سرد: ظل الأمير الأخير، أسطورة الوادي المنسي ( مكتملة )");
});

test("head tags (SEO S5): Sard's own account is the home page's Organization", () => {
  const meta = profileMeta({ user: { ...LAYLA, userName: "sardnovels-official" }, username: "sardnovels-official", pending: false, publicNovelCount: 1 });
  assert.equal(meta.jsonLd[0].mainEntity["@type"], "Organization");
  assert.equal(meta.jsonLd[0].mainEntity["@id"], "https://www.sardnovels.com/#organization");
});

test("head tags: a renamed member's canonical follows the current user name, not the old one in the address", () => {
  const meta = profileMeta({ user: { ...LAYLA, userName: "layla" }, username: "layla-noor", pending: false, publicNovelCount: 1 });
  assert.equal(meta.path, "/profile/layla");
});

test("head tags: a profile that doesn't exist is noindex, follow, without a canonical", () => {
  assert.deepEqual(profileMeta({ user: undefined, username: "nobody", pending: false, publicNovelCount: undefined }), {
    title: "nobody | سرد",
    description: "nobody على سرد، منصة القراءة والكتابة العربية.",
    path: undefined,
    robots: "noindex, follow",
    jsonLd: undefined,
  });
  // While it loads: no robots yet.
  assert.equal(profileMeta({ user: undefined, username: "nobody", pending: true }).robots, undefined);
});

test("profile links open web pages only", () => {
  assert.equal(webAddress("https://x.com/layla"), "https://x.com/layla");
  assert.equal(webAddress(" http://facebook.com/layla "), "http://facebook.com/layla");
  for (const value of ["javascript:alert(1)", "x.com/layla", "", null, "mailto:a@b.c"]) assert.equal(webAddress(value), null, String(value));
});
