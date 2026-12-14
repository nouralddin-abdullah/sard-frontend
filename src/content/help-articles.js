// The help centre (/help, /help/article/:id): its topics and the articles that exist. The web app's pages (pages/help)
// read this list; the SEO worker can render the same pages from it and src/docs/*.md once the help centre is reviewed
// (docs/seo/spa-followups.md §3). Keep this module plain data, free of browser APIs.
//
// Only articles whose file exists are listed. The old help centre listed 26, and 15 of them opened «المقال غير موجود»
// (the audit of 2026-12-13); those were dropped in Phase 6A, with the topic «المشاكل الشائعة», which had none:
//   getting-started: publish-first-novel, follow-writers, explore-novels
//   security: two-factor-auth, privacy-settings, report-security
//   writing: add-chapters, manage-comments, increase-readers, novel-statistics
//   troubleshooting: cant-login, page-loading, images-not-showing, payment-error, formatting-issues
// An article's address is /help/article/<id>; keep the ids. The texts (src/docs) are unchanged.

export const HELP_PATH = "/help";

/** Where people write to Sard (the privacy policy's contact address). */
export const SUPPORT_EMAIL = "support@sardnovels.com";

/** The help centre's topics, in the order the page shows them, each with its articles. */
export const HELP_TOPICS = [
  {
    key: "getting-started",
    title: "البداية",
    description: "ابدأ على القدم الصحيحة! كل ما تحتاج معرفته للبدء في رحلتك معنا.",
    articles: [
      { id: "create-account", title: "كيفية إنشاء حساب جديد", file: "getting-started/create-account.md" },
      { id: "setup-profile", title: "إعداد ملفك الشخصي", file: "getting-started/setup-profile.md" },
    ],
  },
  {
    key: "wallet",
    title: "المحفظة والنقاط",
    description: "إدارة نقاطك والمدفوعات. دعنا نساعدك في ذلك.",
    articles: [
      { id: "recharge-points", title: "كيفية شحن النقاط", file: "wallet/recharge-points.md" },
      { id: "use-points", title: "استخدام النقاط لفتح الفصول المميزة", file: "wallet/use-points.md" },
    ],
  },
  {
    key: "security",
    title: "الحساب والأمان",
    description: "حماية حسابك وخصوصيتك أمر بالغ الأهمية بالنسبة لنا.",
    articles: [{ id: "change-password", title: "تغيير كلمة المرور", file: "security/change-password.md" }],
  },
  {
    key: "writing",
    title: "الكتابة والنشر",
    description: "أدوات وإرشادات للكتّاب. أطلق العنان لإبداعك!",
    articles: [{ id: "rich-text-editor", title: "استخدام محرر النصوص المتقدم", file: "writing/rich-text-editor.md" }],
  },
  {
    key: "reading",
    title: "قوائم القراءة والمكتبة",
    description: "تنظيم رواياتك المفضلة بالطريقة التي تناسبك.",
    articles: [
      { id: "create-reading-lists", title: "إنشاء قوائم قراءة جديدة", file: "reading/create-reading-lists.md" },
      { id: "add-to-lists", title: "إضافة روايات إلى قوائمك", file: "reading/add-to-lists.md" },
      { id: "follow-lists", title: "متابعة قوائم القراءة", file: "reading/follow-lists.md" },
      { id: "manage-library", title: "إدارة المكتبة الشخصية", file: "reading/manage-library.md" },
      { id: "bookmarks", title: "استخدام الإشارات المرجعية", file: "reading/bookmarks.md" },
    ],
  },
];

/** Every article, each with its topic: [{ id, title, file, topic: { key, title } }]. */
export const HELP_ARTICLES = HELP_TOPICS.flatMap((topic) =>
  topic.articles.map((article) => ({ ...article, topic: { key: topic.key, title: topic.title } }))
);

/** The article with this id, or undefined. */
export const helpArticle = (id) => HELP_ARTICLES.find((article) => article.id === id);

/** The searches offered under the help centre's search field. Each finds at least one article (help-search.test.js). */
export const HELP_POPULAR_SEARCHES = ["شحن النقاط", "نسيت كلمة المرور", "نشر رواية"];

export const helpArticlePath = (id) => `${HELP_PATH}/article/${id}`;
export const helpTopicPath = (key) => `${HELP_PATH}#${key}`;
