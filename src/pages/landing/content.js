import { BookOpen, Sparkles, Users } from "lucide-react";
import { ABOUT_HEADING } from "../../utils/seo";

// The copy of «عن سرد» (/about, the old landing page), word for word as the page has always said it; the redesign
// changed its look, not its words. «ما هو سرد؟», added since, is in src/content/about-page.js (the SEO worker shows it
// too). The h1 «اكتشف عالماً من الإبداع» (ABOUT_HEADING, shared with the SEO worker's /about) is
// asserted by the specs and the SEO golden.

export const HERO = {
  label: "عن سرد",
  title: ABOUT_HEADING,
  lead: "اقرأ واكتب وشارك قصصك المفضلة مع ملايين القراء حول العالم",
  read: "ابدأ القراءة الآن",
  register: "إنشاء حساب مجاني",
};

/** The reader comments of the hero's illustration (the old hero's floating comments), on a paragraph of a chapter. */
export const MOCK = {
  caption: "مثال: تعليقات القرّاء على فقرة من فصل",
  novel: "ظلال المدينة القديمة",
  chapter: "الرسالة الأخيرة",
  paragraph: "حين فتحت الرسالة الأخيرة، عرفت أن جدّها لم يمت كما قالوا.",
  comments: [
    { name: "ليلى", time: "منذ دقيقة", text: "ازاي يعمل فيها كدا؟! 😣", likes: 12 },
    { name: "عمر", time: "منذ دقيقتين", text: "لا انتو كدا بتهزرو 🤨" },
    { name: "سارة", time: "منذ 5 دقائق", text: "متشوق للفصل القادم 🥳" },
  ],
};

export const TRENDING = { title: "الأكثر رواجاً الآن", more: "عرض المزيد" };

export const GENRES = {
  title: "استكشف حسب النوع",
  lead: "اختر النوع المفضل لديك واكتشف أفضل الروايات",
  searchTitle: "جميع الأنواع. جميع القصص. كل ما تبحث عنه.",
  searchText: "اكتشف روايتك القادمة المفضلة، أياً كان اهتمامك أو حالتك المزاجية.",
  search: "ابحث عن روايتك",
};

export const FEATURES = {
  title: "لماذا تختار منصتنا؟",
  items: [
    { icon: BookOpen, title: "اكتشف قصصاً لا حصر لها", text: "ملايين الروايات والقصص من كتّاب موهوبين حول العالم" },
    { icon: Sparkles, title: "اكتب قصتك الخاصة", text: "شارك إبداعك مع ملايين القراء واحصل على تقييمات فورية" },
    { icon: Users, title: "انضم لمجتمعنا", text: "تواصل مع القراء والكتاب وشارك في مناقشات مثيرة" },
  ],
};

export const CLOSING = {
  title: "عالم من خيالك",
  text: "حيث تلتقي الكلمات بالأحلام، وتتحول القصص إلى واقع ملموس. ابدأ رحلتك الإبداعية الآن واكتب فصلك الأول في عالم لا حدود له.",
  secondary: { href: "/authorsbenefits", label: "مميزات الكتّاب" },
};
