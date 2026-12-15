import step1Image from "../../assets/wekepdia-step1.png";
import step1Video from "../../assets/Timelinsde 1.mp4";
import step3Video from "../../assets/step3-video.mp4";
import step4Image from "../../assets/step4-entitypreview.webp";

// The copy of the wiki guide (/metwekpeida), word for word as the page has always said it, and its pictures and
// videos. The redesign changed its look (the standard layout, the tokens), not its words.

export const META = {
  title: "دليل ويكبيديا - سرد",
  description: "تعلم كيفية استخدام ويكبيديا سرد بكل سهولة",
  canonical: "https://www.sardnovels.com/metwekpeida",
};

export const HERO = {
  label: "دليل موسوعة الرواية",
  title: "مرحباً بك في ويكبيديا سرد",
  lead: "ابدع موسوعة روايتك وأحيِ عالمك الخاص",
  start: "ابدأ الدليل",
};

/**
 * The four steps, each with its picture or video. `mask`: the first is white lettering on a transparent ground (made
 * for the old brown page), so it is drawn in the text colour through a CSS mask and follows the theme.
 */
export const STEPS = [
  {
    number: "01",
    title: "ما هي ويكبيديا سرد؟",
    text: "موسوعة تفاعلية لروايتك تتيح لك إنشاء وتوثيق الشخصيات والأماكن والأشياء والفصائل والمزيد. امنح قراءك عالماً متكاملاً يستكشفونه",
    // Cropped to the lettering (427×295; it was 779×420 with empty space under it, so it sat high in its card).
    media: { kind: "mask", src: step1Image, width: 427, height: 295, alt: "ما هي ويكبيديا سرد؟" },
  },
  {
    number: "02",
    title: "أنشئ فئات وعناصر",
    text: "قم بإنشاء فئات خاصة بروايتك (شخصيات، أماكن، أشياء، فصائل)، ثم أضف عناصر داخل كل فئة مع تفاصيلها وصورها",
    // 1280×1080 with black bands above and below the recording: shown 16:9, cropped to the recording (as before).
    media: { kind: "video", src: step1Video, width: 1280, height: 1080 },
  },
  {
    number: "03",
    title: "خصص وأضف التفاصيل",
    text: "أضف خصائص مفردة أو قوائم لكل عنصر، واملأ التفاصيل والوصف والعلاقات. أحيِ عالمك ببيانات غنية ومنظمة",
    media: { kind: "video", src: step3Video, width: 1280, height: 720 },
  },
  {
    number: "04",
    title: "هكذا يرى القراء عالمك",
    text: "صفحات جميلة ومنظمة تعرض كل عنصر بتفاصيله وصوره. يستكشف القراء موسوعتك بسهولة ويغوصون في عمق عالم روايتك",
    media: { kind: "image", src: step4Image, width: 1200, height: 1577, alt: "هكذا يرى القراء عالمك" },
  },
];

export const CLOSING = {
  title: "أنت جاهز الآن",
  cta: "ابدأ استكشاف ويكبيديا",
  // What the sign-in sheet says a guest needs an account for.
  signIn: "للوصول إلى أدوات الكاتب",
};
