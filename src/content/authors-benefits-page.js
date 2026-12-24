// The copy of «مميزات الكتّاب» (/authorsbenefits), shared by the app's page (src/pages/authorsbenefits/page.jsx) and the
// SEO worker's page for crawlers (cloudflare-worker/seo-worker.js), so the two always show the same text. Plain data
// without imports: `icon` is the name of a lucide-react icon, which only the app draws. The call to action and the line
// under the questions are both writer pages': ./writer-pages.js. The FAQ is also the page's FAQPage JSON-LD
// (src/pages/writers/faq.js): change it here and both follow.
//
// Every claim is something the product does today; where each is checked (as of 2026-12-13):
//   - the app: Sard for Android on Google Play (build 7, sard-app docs/decisions.md), offline downloads
//     (sard-app data/services/offline), its writer studio and chapter editor (sard-app docs/design-system.md «Writer
//     studio», «Chapter editor»: drafts kept on the phone, offline writing, scheduled publishing, the earnings page);
//   - paragraph comments: Comments.ParagraphId (backend), pages/novel/reader/ReaderParagraph.jsx (web reader);
//   - notifications: INotificationService (new chapter to readers who have the novel in their library; comments,
//     reviews, gifts and subscriptions to the author);
//   - the web studio: pages/work (create, cover, chapter editor with drafts, chapter order, early-access setup);
//   - early access: Application/Privileges/EarlyAccess.cs (10 free chapters, 11 published to enable, up to 20 locked
//     at once, 1–30 days or subscribers only, 100–2000 points); gifts and withdrawals: src/constants/payout-rules.js;
//   - rights: /terms 4.1, 4.2 and 4.4 (src/content/legal/terms-of-service.ar.md); no review before publishing: /terms 4.3.

export const PATH = "/authorsbenefits";

export const META = {
  title: "مميزات الكتّاب في سرد: اكتب روايتك وانشرها واربح من قرّائك",
  // «400,000 كاتب» is the owner's marketing claim, kept as it was (sard-app docs/decisions.md, 2026-12-13).
  description:
    "اكتب روايتك وانشرها فصلًا بفصل على سرد: قرّاء على الموقع والتطبيق، وتعليقات على كل فقرة، وأرباح من الهدايا والوصول المبكر. انضم لأكثر من 400,000 كاتب عربي.",
};

export const HERO = {
  label: "مميزات الكتّاب",
  title: "اكتب روايتك، وانشرها لقرّاء ينتظرون فصلك التالي",
  lead: "سرد منصة عربية لكتابة الروايات ونشرها. يظهر فصلك على الموقع وفي تطبيق أندرويد فور نشره، ويعلّق القرّاء على فقراتك، ويدعمونك بالهدايا والوصول المبكر. النشر مجاني، وروايتك ملكك.",
  secondary: { href: "/earnings", label: "كيف تربح من كتابتك" },
};

export const FEATURES = {
  title: "لماذا تكتب على سرد؟",
  lead: "كل ما تحتاجه لتنشر روايتك وتبني جمهورها، في مكان واحد.",
  items: [
    {
      icon: "MonitorSmartphone",
      title: "قرّاء على الموقع والتطبيق",
      text: "تُقرأ روايتك على الموقع وفي تطبيق سرد لأندرويد على Google Play، بحساب واحد ومكتبة واحدة للقارئ.",
    },
    {
      icon: "WifiOff",
      title: "قراءة دون إنترنت",
      text: "ينزّل القرّاء فصولك في التطبيق ويقرؤونها بلا اتصال، في الطريق وقبل النوم.",
    },
    {
      icon: "MessageSquareText",
      title: "تعليقات على كل فقرة",
      text: "يعلّق القارئ على الفقرة التي أثّرت فيه بالذات، فتعرف أي مشهد أضحكه وأي جملة صدمته، وتردّ عليه.",
    },
    {
      icon: "BellRing",
      title: "إشعار بكل فصل جديد",
      text: "من أضاف روايتك إلى مكتبته يصله إشعار حين تنشر فصلًا، ويصلك إشعار بتعليقات القرّاء على فصولك، وبمراجعاتهم وهداياهم.",
    },
    {
      icon: "BookMarked",
      title: "موسوعة لعالم روايتك",
      text: "اجمع شخصياتك وأماكنك ومصطلحاتك في موسوعة الرواية، ليرجع إليها القارئ كلما تاه في عالمك.",
    },
    {
      icon: "Zap",
      title: "الوصول المبكر",
      text: "اجعل أحدث فصولك للمشتركين أولًا، بسعر اشتراك تحدده أنت، وتصلك قيمته كاملة.",
    },
    {
      icon: "Gift",
      title: "الهدايا والنقاط",
      text: "يرسل القرّاء الهدايا لروايتك بنقاطهم، فتصل قيمتها كاملة إلى محفظتك، ثم تسحبها مالًا.",
    },
    {
      icon: "Star",
      title: "مراجعات وتقييمات",
      text: "يقيّم القرّاء روايتك ويكتبون مراجعاتهم، فيعرف القارئ الجديد لماذا يبدأ بها.",
    },
  ],
};

export const STUDIO = {
  title: "استوديو الكتابة: على الويب وعلى هاتفك",
  lead: "اكتب من حيث تحب: روايتك واحدة في المكانين، وما تنشره من أحدهما يظهر في الآخر.",
  places: [
    {
      icon: "Monitor",
      title: "من المتصفح",
      items: [
        "أنشئ روايتك بغلافها ونبذتها وتصنيفاتها.",
        "اكتب فصولك وانشرها، أو احفظها مسودات حتى تكتمل.",
        "رتّب الفصول كما تريد، وعدّلها متى شئت.",
        "فعّل الوصول المبكر وحدّد سعر الاشتراك.",
      ],
    },
    {
      icon: "Smartphone",
      title: "من تطبيق سرد",
      items: [
        "الصفحة التي تكتب عليها هي الصفحة التي يقرؤها القارئ.",
        "مسودّتك محفوظة على هاتفك أولًا بأول، حتى دون اتصال.",
        "جدولة نشر الفصول في الموعد الذي تختاره.",
        "صفحة «الأرباح»: ما كسبته شهرًا بشهر ورواية برواية.",
      ],
    },
  ],
  link: { href: "/android", label: "حمّل تطبيق سرد" },
  // Under the app page's sample screen (the crawlers' page has no illustrations).
  caption: "مثال من «استوديو الكتابة» في تطبيق سرد",
};

export const STEPS = {
  title: "ابدأ في أربع خطوات",
  items: [
    { title: "أنشئ حسابك", text: "مجانًا، بالبريد الإلكتروني أو بحساب Google." },
    { title: "أنشئ روايتك", text: "من «استوديو الكتابة»: العنوان والنبذة والغلاف والتصنيفات." },
    { title: "انشر فصلك الأول", text: "يظهر للقرّاء فور نشره، أو احفظه مسودة حتى يكتمل." },
    {
      title: "ابنِ جمهورك",
      text: "شارك رابط روايتك، وردّ على التعليقات، وانشر بانتظام. وحين تنشر 11 فصلًا يمكنك تفعيل الوصول المبكر.",
    },
  ],
};

export const RIGHTS = {
  title: "روايتك ملكك",
  lead: "لا عقد احتكار، ولا تنازل عن حقوقك. هذا ما تقوله شروط الاستخدام:",
  items: [
    "ما تكتبه وتنشره في سرد ملكك، ولا تنتقل إلينا ملكيته.",
    "تمنح سرد ترخيصًا غير حصري لعرض روايتك على الموقع والتطبيق، وللتعريف بها في حسابات سرد وإعلاناته بعنوانها وغلافها واسمك واقتباسات قصيرة منها، فلا تصبح حكرًا علينا. وإن لم ترغب في هذا التعريف فراسلنا لنوقفه.",
    "ينتهي الترخيص حين تحذف روايتك أو حسابك.",
    "لن نبيع أعمالك، ولن ننشر فصولها خارج سرد لأغراض تجارية، دون موافقتك.",
  ],
  link: { href: "/terms", label: "اقرأ شروط الاستخدام" },
};

export const EARNING = {
  title: "كيف تربح من كتابتك؟",
  lead: "من قرّائك مباشرة: ما يرسلونه لروايتك يصلك كاملًا.",
  items: [
    { icon: "Gift", title: "الهدايا", text: "تصلك قيمة كل هدية يرسلها القرّاء لروايتك كاملة بالنقاط." },
    {
      icon: "Zap",
      title: "الوصول المبكر",
      text: "اشتراك يدفعه القارئ مرة واحدة للرواية، بسعر تحدده من 100 إلى 2000 نقطة.",
    },
    { icon: "Wallet", title: "السحب", text: "من 1000 نقطة، عبر فودافون كاش أو إنستاباي أو باي بال." },
  ],
  link: { href: "/earnings", label: "تفاصيل نظام الأرباح" },
};

export const FAQ_TITLE = "أسئلة الكتّاب";

export const FAQ = [
  {
    question: "هل النشر على سرد مجاني؟",
    answer:
      "نعم. إنشاء الحساب ونشر الروايات والفصول مجاني. وما يرسله لك القرّاء من هدايا واشتراكات في الوصول المبكر يصل إلى محفظتك كاملًا بالنقاط، ولا يُقتطع منه إلا 10% حين تسحبه مالًا.",
  },
  {
    question: "من يملك روايتي؟",
    answer:
      "أنت. ما تكتبه في سرد ملكك، وتمنحنا ترخيصًا غير حصري لعرضه على الموقع والتطبيق، وللتعريف به في حسابات سرد وإعلاناته باقتباسات قصيرة مع ذكر اسمك، ينتهي حين تحذف روايتك أو حسابك. ولن نبيع أعمالك أو ننشر فصولها خارج سرد لأغراض تجارية دون موافقتك.",
  },
  {
    question: "هل تُراجَع روايتي قبل نشرها؟",
    answer:
      "لا. يظهر فصلك للقرّاء فور نشره، على أن يلتزم بشروط الاستخدام وإرشادات المجتمع، ويحق لسرد إخفاء ما يخالفها أو حذفه.",
  },
  {
    question: "هل أستطيع الكتابة من هاتفي؟",
    answer:
      "نعم، من تطبيق سرد لأندرويد على Google Play: تنشئ روايتك، وتكتب فصولك وتنشرها أو تجدول نشرها، وتُحفظ مسودّتك على هاتفك حتى دون اتصال. ويمكنك الكتابة أيضًا من المتصفح على أي جهاز.",
  },
  {
    question: "كيف أربح من رواياتي؟",
    answer:
      "من مصدرين: الهدايا التي يرسلها القرّاء لروايتك، واشتراكاتهم في الوصول المبكر. تصل النقاط إلى محفظتك كاملة، وتصبح قابلة للسحب بعد 30 يومًا من كسبها، والحد الأدنى للسحب 1000 نقطة. التفاصيل في صفحة «نظام الأرباح».",
  },
  {
    question: "متى يمكنني تفعيل الوصول المبكر؟",
    answer:
      "حين تنشر 11 فصلًا على الأقل، فالفصول العشرة الأولى تبقى مجانية للجميع دائمًا. يقفل التفعيل أحدث فصولك، حتى 20 فصلًا منها، وتختار سعر الاشتراك من 100 إلى 2000 نقطة.",
  },
  {
    question: "هل يمكنني نشر ترجمة أو رواية لكاتب آخر؟",
    answer:
      "نعم، بشرط أن تحصل على إذن مؤلفها الأصلي أو صاحب الحقوق فيها، وأن تذكر اسمه. ولا يجوز أن تنسب عمل غيرك إلى نفسك.",
  },
];

export const CLOSING = {
  title: "قصتك تنتظر قرّاءها",
  text: "أنشئ حسابك، واكتب الفصل الأول اليوم. والباقي يأتي فصلًا بعد فصل.",
  secondary: { href: "/earnings", label: "نظام الأرباح" },
};
