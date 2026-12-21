// The copy of «نظام الأرباح» (/earnings), shared by the app's page (src/pages/earnings/page.jsx) and the SEO worker's page
// for crawlers (cloudflare-worker/seo-worker.js), so the two always show the same text. Plain data without imports:
// `icon` is the name of a lucide-react icon, which only the app draws. The worked example's rows come from
// src/pages/earnings/worked-example.js, the withdrawal rules from src/constants/payout-rules.js; the call to action and
// the line under the questions are both writer pages': ./writer-pages.js. The FAQ is also the page's FAQPage JSON-LD
// (src/pages/writers/faq.js): change it here and both follow.
//
// Every rule is the API's (Sareed-novels-backend, as of 2026-12-13):
//   - a gift or an early-access subscription moves its whole price to the author (WalletService.TransferPointsAsync);
//     gifts are public (terms 5.4) and listed on the novel's page and its supporters;
//   - early access: Application/Privileges/EarlyAccess.cs (10 free chapters, 11 published to enable, 100–2000 whole
//     points, 7 days by default and 1–30 days or subscribers only, which the app sets: sard-app EarlyAccessScreen; the
//     website's setup sends the default) and PrivilegeService (the subscription is paid once and is permanent; the
//     author can free a chapter or turn it off);
//   - readers' points: Google Play packs in the app (Play Billing on since 2026-09-29, sard-app docs/release.md) and
//     website top-ups by Vodafone Cash, InstaPay or PayPal (RequestRechargeCommandHandler);
//   - withdrawing: src/constants/payout-rules.js (30-day hold, 10 points = 1 EGP, 10% deducted, 1000 points minimum,
//     review in 12–24 hours, VodafoneCash/InstaPay/PayPal: Domain/Constants/PaymentMethod.cs), from «المحفظة» on the
//     member's own profile (components/profile/WithdrawPointsModal.jsx); the app shows earnings in points only
//     (sard-app docs/decisions.md), month by month and novel by novel (EarningsScreen); taxes: terms 5.5.

export const PATH = "/earnings";

export const META = {
  title: "الربح من كتابة الروايات على سرد | نظام أرباح الكتّاب",
  description:
    "حوّل كلماتك إلى مصدر دخل: هدايا القرّاء واشتراكاتهم في الوصول المبكر تصلك كاملة، وتسحب أرباحك بفودافون كاش أو إنستاباي أو باي بال ابتداءً من 1000 نقطة.",
};

export const HERO = {
  label: "نظام الأرباح",
  // The page's h1 since before the redesign (check C7 keeps its text).
  title: "حوّل كلماتك إلى مصدر دخل",
  lead: "على سرد يربح الكاتب من قرّائه مباشرة: الهدايا التي يرسلونها لروايتك، واشتراكاتهم في الوصول المبكر لأحدث فصولك. تصل نقاطها إلى محفظتك كاملة، ثم تسحبها مالًا.",
  secondary: { href: "#withdraw", label: "شروط السحب" },
};

export const SOURCES = {
  title: "مصدران للأرباح",
  lead: "كلاهما من قرّائك، وكلاهما يصلك كاملًا بالنقاط.",
  // caption: under the app page's sample screen (the crawlers' page has no illustrations).
  items: [
    {
      icon: "Gift",
      title: "هدايا القرّاء",
      text: "يختار القارئ هدية وعددها ويرسلها لروايتك، فتنتقل قيمتها كاملة إلى محفظتك. والهدايا علنية: تظهر في صفحة روايتك وبين داعميها، فيرى الجميع من يدعمك.",
      facts: [
        "لا نسبة لسرد من الهدية: تصلك نقاطها كلها.",
        "يمكن للقرّاء إهداء روايتك من أول فصل تنشره.",
        "يصلك إشعار بكل هدية، ومعها رسالة القارئ إن كتب لك.",
      ],
      caption: "مثال من هدايا الرواية كما تظهر للقرّاء",
    },
    {
      icon: "Zap",
      title: "الوصول المبكر",
      text: "اجعل أحدث فصولك للمشتركين أولًا. يدفع القارئ سعر الاشتراك مرة واحدة، فيقرأ فصول روايتك المقفلة الآن وفي ما بعد، وتصلك قيمته كاملة.",
      facts: [
        "تحدد السعر بنفسك: من 100 إلى 2000 نقطة.",
        "تبقى الفصول العشرة الأولى مجانية للجميع، فيمكنك تفعيله حين تنشر 11 فصلًا.",
        "يُفتح كل فصل مقفل للجميع بعد 7 أيام، أو بعد مدة تختارها من التطبيق من يوم إلى 30 يومًا، أو يبقى للمشتركين فقط.",
        "ومن تطبيق سرد يمكنك فتح أي فصل للجميع، أو إيقاف الوصول المبكر متى شئت.",
      ],
      caption: "مثال من قائمة الفصول كما يراها القارئ",
    },
  ],
};

export const READER_POINTS = {
  title: "من أين تأتي نقاط القرّاء؟",
  lead: "يشتري القرّاء النقاط ثم ينفقونها على الهدايا والاشتراكات، فتنتقل إليك.",
  ways: [
    { icon: "Smartphone", title: "من تطبيق سرد", text: "يشتري القارئ باقات النقاط عبر Google Play." },
    { icon: "Monitor", title: "من الموقع", text: "يشحن القارئ نقاطه بفودافون كاش أو إنستاباي أو باي بال." },
  ],
};

export const STEPS = {
  title: "من دعم القارئ إلى محفظتك",
  items: [
    { title: "تنشر روايتك", text: "فصلًا بعد فصل، على الموقع والتطبيق." },
    { title: "يدعمك القرّاء", text: "بهدية لروايتك، أو باشتراك في الوصول المبكر." },
    { title: "تصلك النقاط كاملة", text: "تُضاف إلى محفظتك فورًا، وتبقى معلّقة 30 يومًا من تاريخ كسبها." },
    { title: "تسحب أرباحك", text: "ابتداءً من 1000 نقطة، وتراجع إدارة سرد طلبك خلال 12 إلى 24 ساعة." },
  ],
};

// «مثال بالأرقام»: its figures are worked out in src/pages/earnings/worked-example.js, which has the rules' sources.
export const EXAMPLE_SECTION = {
  title: "مثال بالأرقام",
  text: "روايتك فيها 30 فصلًا، وفعّلت الوصول المبكر بسعر 200 نقطة للاشتراك. هكذا تُحسب أرباح شهر:",
  rules: [
    "يصلك سعر الاشتراك وقيمة الهدية كاملين بالنقاط.",
    "بعد 30 يومًا من كسبها تصبح النقاط قابلة للسحب.",
    "عند السحب تُحسب كل 10 نقاط بجنيه، ويُقتطع 10%.",
  ],
  note: "مثال توضيحي يطبّق قواعد البرنامج، وليس وعدًا بأرباح.",
};

export const WITHDRAW = {
  title: "شروط السحب",
  lead: "كما يطبّقها سرد اليوم على كل طلب:",
  facts: [
    { label: "الحد الأدنى للسحب", value: "1,000 نقطة" },
    { label: "قيمة النقاط عند السحب", value: "كل 10 نقاط بجنيه" },
    { label: "الاقتطاع عند السحب", value: "10%" },
    { label: "تعليق الأرباح قبل سحبها", value: "30 يومًا" },
    { label: "مراجعة الطلب", value: "12 إلى 24 ساعة" },
  ],
  methodsTitle: "طرق الاستلام",
  methods: ["فودافون كاش", "إنستاباي", "باي بال"],
  // PayPal pays in US dollars (WithdrawPointsModal.jsx, PointsConstants.USDToEGPRate).
  methodsNote: "عبر باي بال يُحوَّل المبلغ إلى الدولار.",
  rulesTitle: "القواعد كاملة",
  where:
    "تطلب السحب من «المحفظة» في ملفك الشخصي على الموقع: تختار عدد النقاط وطريقة الاستلام، وتكتب بيانات الاستلام. وفي تطبيق سرد تتابع أرباحك بالنقاط، شهرًا بشهر ورواية برواية.",
};

export const FAQ_TITLE = "أسئلة عن الأرباح";

export const FAQ = [
  {
    question: "هل يأخذ سرد نسبة من الهدايا والاشتراكات؟",
    answer: "لا. تصل قيمة الهدية أو الاشتراك كاملة إلى محفظتك بالنقاط. ويُقتطع 10% فقط حين تسحب أرباحك مالًا.",
  },
  {
    question: "كم تساوي النقاط عند السحب؟",
    answer: "كل 10 نقاط بجنيه مصري واحد، ثم يُقتطع 10%، فتستلم 90 جنيهًا عن كل 1000 نقطة.",
  },
  {
    question: "ما الحد الأدنى للسحب؟",
    answer: "1000 نقطة من أرباحك القابلة للسحب.",
  },
  {
    question: "لماذا تبقى الأرباح معلّقة 30 يومًا؟",
    answer:
      "لأن عملية الشراء التي جاءت منها النقاط قد تُسترد خلال هذه المدة، وقد تُلغى عندها الأرباح المعلّقة التي جاءت منها. بعد 30 يومًا من كسبها تصبح قابلة للسحب.",
  },
  {
    question: "هل أستطيع سحب النقاط التي اشتريتها؟",
    answer:
      "لا. تُسحب الأرباح وحدها: الهدايا واشتراكات الوصول المبكر التي تصلك من القرّاء. أما النقاط المشتراة من الموقع أو من Google Play فتُستخدم داخل سرد فقط.",
  },
  {
    question: "كيف أطلب السحب، ومتى يصلني المال؟",
    answer:
      "من «المحفظة» في ملفك الشخصي على الموقع: تختار عدد النقاط وطريقة الاستلام (فودافون كاش أو إنستاباي أو باي بال) وتكتب بيانات الاستلام. تراجع إدارة سرد كل طلب خلال 12 إلى 24 ساعة، وتحوّل المبلغ بعد الموافقة عليه.",
  },
  {
    question: "هل أحتاج إلى عدد معيّن من الفصول لأبدأ الربح؟",
    answer: "لا للهدايا: يمكن للقرّاء إهداء روايتك من أول فصل. أما الوصول المبكر فيحتاج 11 فصلًا منشورًا على الأقل.",
  },
  {
    question: "من يدفع الضرائب على أرباحي؟",
    answer: "أنت مسؤول عن أي ضرائب تترتب على أرباحك وفق قانون بلدك.",
  },
];

export const CLOSING = {
  title: "اكتب، وانشر، ودع قرّاءك يدعمونك",
  text: "كل فصل تنشره فرصة لقارئ جديد يهدي روايتك أو يشترك في فصولها المبكرة.",
  secondary: { href: "/authorsbenefits", label: "مميزات الكتّاب" },
};
