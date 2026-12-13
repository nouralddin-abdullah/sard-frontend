// The site's navigation targets and which paths light each one up (docs/design/web-design-system.md §11.1, §11.2).
// Plain data and functions, so the header, the bottom nav, the footer and the tests read the same rules.

const startsWith = (pathname, prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export const isHome = (pathname) => pathname === "/";
export const isDiscover = (pathname) => startsWith(pathname, "/search") || startsWith(pathname, "/genre");
export const isLibrary = (pathname) => startsWith(pathname, "/library");
export const isLeaderboard = (pathname) => startsWith(pathname, "/leaderboard");
export const isContests = (pathname) => startsWith(pathname, "/contests");
export const isNotifications = (pathname) => startsWith(pathname, "/notifications");

/** The desktop header links (from 1024). المسابقات is a menu, so it is not here. */
export const HEADER_LINKS = [
  { key: "home", href: "/", active: isHome },
  { key: "discover", href: "/search", active: isDiscover },
  { key: "library", href: "/library", active: isLibrary },
  { key: "leaderboard", href: "/leaderboard", active: isLeaderboard },
];

/** The bottom nav's four slots (below 1024). اكتشف also covers the pages it leads to on a phone. */
export const BOTTOM_LINKS = [
  { key: "home", href: "/", active: isHome },
  {
    key: "discover",
    href: "/search",
    active: (pathname) => isDiscover(pathname) || isLeaderboard(pathname) || isContests(pathname),
  },
  {
    key: "library",
    href: "/library",
    active: (pathname) => isLibrary(pathname) || startsWith(pathname, "/reading-list"),
  },
  { key: "notifications", href: "/notifications", active: isNotifications },
];

export const STUDIO_PATH = "/dashboard/works";
export const LOGIN_PATH = "/login";
export const REGISTER_PATH = "/register";

/** The member's own pages, from the account menu (user names are a-z, 0-9 and -._+ only, so they go in as they are). */
export const profilePath = (userName) => `/profile/${userName}`;
export const readingListsPath = (userName) => `${profilePath(userName)}?tab=reading-lists`;
export const walletPath = (userName) => `${profilePath(userName)}?tab=points`;
