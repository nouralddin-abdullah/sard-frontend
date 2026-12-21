// What both writer pages (/authorsbenefits, /earnings) say besides their own copy (./authors-benefits-page.js,
// ./earnings-page.js): the call to action and the line under the questions. Shared by the app (src/pages/writers) and the
// SEO worker's pages for crawlers, which are a guest's. Plain data, without imports.

/** «ابدأ الكتابة الآن», with the line under it for a guest and her sign-in link (their addresses: writer-cta.js). */
export const WRITER_CTA = {
  label: "ابدأ الكتابة الآن",
  guestNote: "الحساب مجاني، والنشر مجاني. لديك حساب؟",
  signIn: "سجّل الدخول",
};

/** Under each page's questions: where to ask anything else. */
export const WRITER_HELP = {
  question: "سؤالك ليس هنا؟",
  link: { href: "/help", label: "مركز المساعدة" },
  email: "support@sardnovels.com",
};
