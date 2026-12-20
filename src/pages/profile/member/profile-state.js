import {
  SITE_URL,
  breadcrumbListJsonLd,
  isIndexableProfile,
  profileDescription,
  profilePageJsonLd,
  profileTitle,
} from "../../../utils/seo.js";

// The profile page's logic without React (docs/design/page-inventory.md Phase 3B): its route tabs, which state it is
// in, and its head tags, which must stay exactly as before the redesign (tests/seo-meta/golden.json, check C6).

/** The route tabs (?tab=), in their order. The wallet is the owner's alone. Unchanged URLs (DS §16). */
export const PROFILE_TABS = ["about-me", "my-works", "reading-lists", "points"];
export const DEFAULT_TAB = "about-me";

/** The tabs this viewer has: all four on her own profile, the first three on anyone else's. */
export const tabsFor = (own) => PROFILE_TABS.filter((tab) => own || tab !== "points");

/** The tab to show for ?tab=: one this viewer has, else the default (a visitor's ?tab=points shows the posts). */
export const currentTab = (param, own) => (tabsFor(own).includes(param) ? param : DEFAULT_TAB);

/**
 * Works asked for at a time: the works tab's pages, and the page's own question whether its member is an author (the
 * same query, so it is asked once).
 */
export const WORKS_PAGE_SIZE = 12;

/** A profile's address, under the current user name. */
export const profilePath = (userName) => `/profile/${encodeURIComponent(userName)}`;

/** A tab's address: the profile with ?tab=, and none for the default tab (as the old page wrote them). */
export const tabHref = (userName, tab) => (tab === DEFAULT_TAB ? profilePath(userName) : `${profilePath(userName)}?tab=${tab}`);

/** The name a profile shows: the display name, else the user name, else `fallback` (the name in the address). */
export const displayNameOf = (user, fallback = "") => (user?.displayName || "").trim() || user?.userName || fallback;

/**
 * Which state the page is in: "ready" (a profile to show; it stays when a later refetch fails), "loading", "missing"
 * (404 UserNotFound: a name nobody has, a deleted account, or a member who blocked the viewer; 400 for a name that
 * can't be one) or "failed" (anything else, worth a retry).
 */
export const profileView = ({ user, pending, error }) => {
  if (user) return "ready";
  if (pending) return "loading";
  const status = error?.status;
  if (!error || status === 404 || status === 400) return "missing";
  return "failed";
};

/**
 * The head tags, as the SEO worker renders the profile for crawlers (src/utils/seo.js): «روايات {name} | سرد» for an
 * author with a public novel, «{name} | سرد» otherwise; a bio that says something, else for an author their novels'
 * titles, else a sentence with the user name (profileDescription); the canonical under the current user name (so it
 * follows a renamed member); "noindex, follow" once known to be a member without a public novel or whose novels have no
 * chapter yet and no bio to speak of (isIndexableProfile), or a profile that doesn't exist; and
 * once the novels are known, the ProfilePage and the trail. `publicNovelCount` is undefined until known (and on her own
 * profile, which doesn't ask); `publicNovels` are the works' first page (the worker reads 50, the page 12: the
 * description is cut at 160 characters long before 12 titles).
 */
export const profileMeta = ({ user, username, pending, publicNovelCount, publicNovels = [] }) => {
  const name = displayNameOf(user, username);
  const isAuthor = publicNovelCount > 0;
  const title = profileTitle(name, isAuthor);
  const path = user?.userName ? profilePath(user.userName) : undefined;
  const url = path ? `${SITE_URL}${path}` : undefined;
  const novelTitles = isAuthor ? (publicNovels ?? []).filter((novel) => novel && !novel.isDraft).map((novel) => novel.title) : [];
  return {
    title,
    // A profile that doesn't exist (noindex; the worker answers it 404) keeps the plain sentence.
    description: user
      ? profileDescription({ name, userName: user.userName, bio: user.userBio, novelTitles })
      : `${name} على سرد، منصة القراءة والكتابة العربية.`,
    path,
    robots:
      !pending &&
      (!user ||
        (publicNovelCount !== undefined &&
          !isIndexableProfile({ novels: publicNovels, novelCount: publicNovelCount, bio: user.userBio })))
        ? "noindex, follow"
        : undefined,
    jsonLd:
      url && publicNovelCount !== undefined
        ? [profilePageJsonLd({ user, name, title, url, novelCount: publicNovelCount }), breadcrumbListJsonLd([{ name, url }])]
        : undefined,
  };
};

/** The API may keep a picture's file name when it is replaced: the time of the last fetch makes the URL new. */
export const freshUrl = (url, version) => (url ? `${url}${url.includes("?") ? "&" : "?"}t=${version}` : null);

/** A web address a profile may link to (Facebook, X): http(s) only, as the settings check them; else null. */
export const webAddress = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};
