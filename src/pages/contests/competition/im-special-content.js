import returnedMercImage from "../../../assets/contest/im-special/returned-merc.webp";
import systemCheatingImage from "../../../assets/contest/im-special/system-cheating.webp";
import singleSpellImage from "../../../assets/contest/im-special/single-spell.webp";
import girlSoundsImage from "../../../assets/contest/im-special/gril-sounds.webp";

// What «أنا مميز» (/contests/im-special) says beyond what the API sends: the owner's tagline, the four ideas it offers
// and the note under them, word for word as the page has always shown them. The images are 768×1152 (2:3).

export const COMPETITION_SLUG = "im-special";

export const TAGLINE = "احتفِ بالاختلاف، اكتب عن شخصيات فريدة تتحدى المألوف!";

export const THEMES = [
  {
    number: 1,
    category: "النجاة",
    title: "المرتزق العائد",
    description:
      "شاب كان مسافرًا مع عائلته وهو صغير، لكن الطائرة سقطت ونجا في جزيرة نائية. وجدته منظمة سرية ودربته في برنامج قاسٍ حتى أصبح مرتزقًا محترفًا. بطريقة ما عاد لأهله... كيف سيتعايش مع المدرسة الجديدة ويحمي أصدقاءه وإخوته من ماضيه الذي يطارده؟",
    image: returnedMercImage,
  },
  {
    number: 2,
    category: "النظام",
    title: "أعتقد اني اغش",
    description:
      "شاب في الجيش يستيقظ فجأة ليجد نفسه يمتلك نظامًا خارقًا: كشف ما وراء الجدران، تصويب تلقائي لا يُخطئ، وقدرات لا يمكن تفسيرها. يستخدم هذا النظام ليتفوق في الحرب والمهمات المستحيلة... لكن من أين جاء هذا النظام؟ وما الثمن؟",
    image: systemCheatingImage,
  },
  {
    number: 3,
    category: "السحر",
    title: "تعويذة واحدة",
    description:
      "في أكاديمية السحر، الجميع يتقن عشرات التعاويذ إلا هو... شاب لا يستطيع استخدام سوى تعويذة واحدة فقط. يتنمرون عليه ويظنونه الأضعف، لكنهم لا يعلمون أن تلك التعويذة الوحيدة تخفي قوة لا يتخيلها أحد.",
    image: singleSpellImage,
  },
  {
    number: 4,
    category: "الأصوات",
    title: "همسات لا يسمعها أحد",
    description:
      "بنت تسمع أصواتًا غريبة لا يسمعها غيرها... الأطباء يقولون إنها مريضة، لكنها تكتشف أن هذه الأصوات ليست وهمًا. إنها تحذيرات، رسائل، وأحيانًا... أرواح تطلب المساعدة.",
    image: girlSoundsImage,
  },
];

export const THEMES_NOTE = "* يمكنك استخدام أي فكرة من خيالك، المهم أن تكون متعلقة بموضوع المسابقة";
