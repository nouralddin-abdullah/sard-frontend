// The Sard app for Android is available on Google Play. The banner on every page except /android links directly to it.
//
// This module is what every page needs: the banner's texts and the production link. The legacy join page's own texts and
// pictures are in content/android-beta-page.js, so they load with that page only. The SEO worker
// (cloudflare-worker/seo-worker.js) uses those. Keep them free of browser APIs.
//
// Texts marked "owner" are the owner's, as written in the issue «جرّب تطبيق سرد لأندرويد»; don't reword them.

export const ANDROID_BETA_PATH = "/android";

export const ANDROID_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.sardnovels.app&pcampaignid=web_share";

export const ANDROID_PLAY_LINK_LABEL =
  "حمّل تطبيق سرد لأندرويد من Google Play (يفتح في تبويب جديد)";

export const isAndroidBetaPath = (path) => {
  const normalized = path.toLowerCase();
  return normalized === ANDROID_BETA_PATH || normalized === `${ANDROID_BETA_PATH}/`;
};

/** The join page's name in links to it (the site footer) and in the crawler page's breadcrumbs. */
export const ANDROID_BETA_NAME = "جرّب تطبيق سرد لأندرويد"; // owner

export const ANDROID_BETA_BANNER = {
  label: "تطبيق سرد لأندرويد",
  text: "تطبيق سرد لأندرويد متاح الآن على Google Play",
  button: "حمّل التطبيق",
  close: "إخفاء الإعلان",
};
