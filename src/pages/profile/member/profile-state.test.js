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
  assert.deepEqual(profileMeta({ user: LAYLA, username: "layla-noor", pending: false, publicNovelCount: 2 }), {
    title: "روايات ليلى نور | سرد",
    description: LAYLA.userBio,
    path: "/profile/layla-noor",
    robots: undefined,
  });
});

test("head tags: a member without a public novel is noindex, follow once known; not before", () => {
  const known = profileMeta({ user: { ...LAYLA, userBio: null }, username: "layla-noor", pending: false, publicNovelCount: 0 });
  assert.equal(known.title, "ليلى نور | سرد");
  assert.equal(known.description, "ليلى نور على سرد، منصة القراءة والكتابة العربية.");
  assert.equal(known.robots, "noindex, follow");
  const unknown = profileMeta({ user: LAYLA, username: "layla-noor", pending: false, publicNovelCount: undefined });
  assert.equal(unknown.robots, undefined);
  assert.equal(unknown.title, "ليلى نور | سرد");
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
  });
  // While it loads: no robots yet.
  assert.equal(profileMeta({ user: undefined, username: "nobody", pending: true }).robots, undefined);
});

test("profile links open web pages only", () => {
  assert.equal(webAddress("https://x.com/layla"), "https://x.com/layla");
  assert.equal(webAddress(" http://facebook.com/layla "), "http://facebook.com/layla");
  for (const value of ["javascript:alert(1)", "x.com/layla", "", null, "mailto:a@b.c"]) assert.equal(webAddress(value), null, String(value));
});
