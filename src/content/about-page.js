// What «عن سرد» (/about) says Sard is and who runs it, with the page's title and description. The web app's page
// (src/pages/landing/page.jsx) and the SEO worker's crawler page (renderLanding in cloudflare-worker/seo-worker.js) both
// show this module. Keep it free of browser APIs.
//
// The text is the owner's, word for word: don't reword, cut or add to it. Only its split into paragraphs is the page's.

import { ANDROID_BETA_PATH } from "../utils/android-beta.js";

const EMAIL = "support@sardnovels.com";

// The two sentences the description takes whole.
const WHAT_SARD_IS = "سرد (Sard Novels) منصة عربية لقراءة الروايات وكتابتها، يديرها مطوّر مستقل من مصر.";
const WHAT_WRITERS_GET = "النشر مجاني، ويربح الكاتب من هدايا القرّاء واشتراكات الوصول المبكر.";

export const ABOUT_META = {
  title: "عن سرد | منصة عربية لقراءة الروايات وكتابتها",
  description: `${WHAT_SARD_IS} ${WHAT_WRITERS_GET}`,
};

/** «ما هو سرد؟»: each paragraph as text and links ({ href, label }) in order. */
export const ABOUT_SARD = {
  title: "ما هو سرد؟",
  paragraphs: [
    [WHAT_SARD_IS],
    [
      "ينشر الكتّاب رواياتهم فصلًا بعد فصل، ويقرؤها القرّاء على الموقع أو في ",
      { href: ANDROID_BETA_PATH, label: "تطبيق أندرويد" },
      `، مع إمكانية تحميل الفصول وقراءتها بدون إنترنت. ${WHAT_WRITERS_GET}`,
    ],
    ["للتواصل: ", { href: `mailto:${EMAIL}`, label: EMAIL }],
  ],
};
