// Sard's official accounts on social networks (the owner approved them on 2026-12-20; the TikTok profile links
// sardnovels.com). Everything that links them reads them from here: the Organization's sameAs (src/utils/seo.js), the
// site footer's «تابعنا» row and the line on /about, and the SEO worker's footer and /about. Changing an address is a
// one-line edit here. Plain data, no browser APIs (the worker imports it).

/** In the order the footer shows them. name: the network's name as written in Arabic. */
export const SOCIAL_ACCOUNTS = [
  { key: "facebook", name: "فيسبوك", url: "https://www.facebook.com/1481346861737803" },
  { key: "instagram", name: "إنستغرام", url: "https://www.instagram.com/sardnovels/" },
  { key: "tiktok", name: "تيك توك", url: "https://www.tiktok.com/@sardnovels" },
];

/** The heading of the footer's row of accounts. */
export const SOCIAL_HEADING = "تابعنا";

/** A link's accessible name: «سرد على إنستغرام». */
export const socialLinkLabel = (account) => `سرد على ${account.name}`;

/**
 * Every link to an account opens in a new tab; `me` says the account is the site's own (the same owner), `noopener`
 * keeps the new tab from reaching this one.
 */
export const SOCIAL_LINK_TARGET = "_blank";
export const SOCIAL_LINK_REL = "me noopener";

/**
 * The line on /about, «تابع سرد على فيسبوك وإنستغرام وتيك توك.», as text and accounts in order (each account a link
 * named by the network), so the app and the worker write the same sentence.
 */
export const socialFollowLine = () => [
  "تابع سرد على ",
  ...SOCIAL_ACCOUNTS.flatMap((account, index) => (index ? [" و", account] : [account])),
  ".",
];
