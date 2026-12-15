// The site's default head: the title and the tags index.html marks data-rh (react-helmet-async's), word for word. Pages
// without meta of their own show them; /login and /register put them back on purpose (DefaultMeta), so that after an
// in-app move from a page with its own tags (a studio page's title and noindex) they read as on a fresh load: the
// indexable default head docs/seo/indexing-decisions.md keeps for them. default-head.test.js checks this list against
// index.html. Keep this module free of browser APIs.

import { DEFAULT_SHARE_IMAGE, LANDING_DESCRIPTION, SITE_NAME, SITE_TITLE } from "./seo.js";

export const DEFAULT_TITLE = SITE_TITLE;

/** index.html's data-rh <meta> tags, in its order: `name` or `property`, and `content`. */
export const DEFAULT_META = [
  { name: "description", content: LANDING_DESCRIPTION },
  { name: "keywords", content: "روايات عربية، قصص، كتابة، قراءة، سرد، روايات، أدب عربي" },
  { name: "author", content: SITE_NAME },
  { name: "robots", content: "index, follow" },
  { property: "og:title", content: SITE_TITLE },
  { property: "og:description", content: LANDING_DESCRIPTION },
  { property: "og:type", content: "website" },
  { property: "og:image", content: DEFAULT_SHARE_IMAGE },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:site_name", content: SITE_NAME },
  { property: "og:locale", content: "ar_AR" },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: SITE_TITLE },
  { name: "twitter:description", content: LANDING_DESCRIPTION },
  { name: "twitter:image", content: DEFAULT_SHARE_IMAGE },
];
