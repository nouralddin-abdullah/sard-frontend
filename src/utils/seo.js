// Page titles and descriptions shared by the web app and the SEO worker (cloudflare-worker/seo-worker.js), which serves
// the same pages to crawlers as plain HTML. Keep this module free of browser APIs.

import { GENRE_PAGES } from "../content/genre-pages.js";
import { normalizeArabic, stripDecoration } from "./arabic-text.js";
import { GENRES } from "./genreSections.js";
import { translateGenre } from "./translate-genre.js";
import { SITE_URL } from "./site-url.js";
import { countLetters, hasRealWikiName } from "./wiki-pages.js";

export { SITE_URL };
export const SITE_NAME = "سرد";
export const SITE_TITLE = "سرد - منصة القراءة والكتابة العربية";
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og-default.jpg`;
export const SITE_LOGO = { url: `${SITE_URL}/logo.png`, width: 362, height: 202 };

/** The Android app's Google Play listing, without tracking parameters (structured data names it as the app). */
export const ANDROID_APP_LISTING = "https://play.google.com/store/apps/details?id=com.sardnovels.app";

/** Title tags longer than this get cut in search results (about 600 px). */
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

/**
 * The h1 of «عن سرد» (/about), as the page has always said it (src/pages/landing/content.js shows it; the SEO worker's
 * crawler page of /about uses it too, so both say the same).
 */
export const ABOUT_HEADING = "اكتشف عالماً من الإبداع";

export const LANDING_DESCRIPTION =
  "سرد منصة عربية لقراءة الروايات وكتابتها: روايات أصلية يكتبها كتّاب عرب في الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي، تُنشر فصلاً بعد فصل.";

export const HOME_TITLE = "سرد - منصة الروايات العربية | اكتشف وشارك قصصك المفضلة";
export const HOME_DESCRIPTION =
  "تابع أحدث الروايات العربية وأكثرها رواجاً على سرد، وتصفح الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي وغيرها، واقرأ الفصول الجديدة فور نشرها.";

// ─── Genre pages ───

// The genre's own texts (src/content/genre-pages.js) by its Arabic name, as the pages pass it (translateGenre), or slug.
const GENRE_SLUGS = new Map(GENRES.flatMap((g) => [[translateGenre(g.name), g.slug], [g.slug, g.slug]]));
const genreTexts = (genre) => GENRE_PAGES[GENRE_SLUGS.get(genre)] ?? null;
const genrePhrase = (genre) => genreTexts(genre)?.phrase ?? `روايات ${genre}`;

/** Genre page title and description; page 2 onwards is its own page with its own title. genre: the Arabic name. */
export const genrePageTitle = (genre, page = 1) =>
  page > 1
    ? `${genrePhrase(genre)} عربية - صفحة ${page} | ${SITE_NAME}`
    : `${genrePhrase(genre)} عربية - اقرأ أونلاين | ${SITE_NAME}`;

export const genrePageDescription = (genre, page = 1, totalPages = 0) =>
  `${
    genreTexts(genre)?.description ??
    `${genrePhrase(genre)} عربية أصلية على سرد يكتبها كتّاب عرب وتُنشر فصلاً بعد فصل. اقرأها أونلاين وتابع فصولها الجديدة.`
  }${page > 1 && totalPages ? ` صفحة ${page} من ${totalPages}.` : ""}`;

/** Three or four sentences about the genre on Sard, shown above its novels ("" for a genre without its own text). */
export const genrePageIntro = (genre) => genreTexts(genre)?.intro ?? "";

/** The heading of a genre page's newest novels: «أحدث روايات رومانسية», «أحدث روايات كوميدية». */
export const genreNewestHeading = (genre) => `أحدث ${genrePhrase(genre)}`;

/** The account deletion page's name in its breadcrumb trail (the app's /delete-account and the worker's). */
export const DELETE_ACCOUNT_NAME = "حذف الحساب";

/** A member's profile: authors are listed under their novels, everyone else under their name. */
export const profileTitle = (name, isAuthor) => (isAuthor ? `روايات ${name} | سرد` : `${name} | سرد`);

/** WebSite structured data with the site search, for the landing and home pages. */
export const websiteJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  alternateName: ["Sard", "Sard Novels"],
  url: `${SITE_URL}/`,
  description: LANDING_DESCRIPTION,
  inLanguage: "ar",
  publisher: {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
  },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
});

/** The site as the publisher of a page's work (a novel's Book): a reference to organizationJsonLd by its @id. */
export const publisherJsonLd = () => ({
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
});

/**
 * The organization behind the site, for the home page. sameAs lists only addresses that are verifiably Sard's own: the
 * Google Play listing of the app (com.sardnovels.app). The site links no official social accounts; add them here once
 * it does.
 */
export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  alternateName: ["Sard", "Sard Novels"],
  url: `${SITE_URL}/`,
  logo: { "@type": "ImageObject", url: SITE_LOGO.url, width: SITE_LOGO.width, height: SITE_LOGO.height },
  description: LANDING_DESCRIPTION,
  email: "support@sardnovels.com",
  sameAs: [ANDROID_APP_LISTING],
});

/** Plain text of at most max characters, cut at a word with an ellipsis. */
export const clip = (text, max = 160) => {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
};

/** Editor HTML or plain text -> one line of plain text (tags become spaces, common character references decoded). */
const plainText = (html) =>
  String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

// ─── Novels ───

// A status that authors write into their titles: «(مكتملة)», «/ كاملة», «(قيد التعديل)», «( جاري تعديل السرد )».
// Matched on normalized text (normalizeArabic: ة -> ه, ى -> ي) with dashes and dots as spaces.
const STATUS_NOISE =
  /^(?:مكتمل|مكتمله|كامل|كامله|مستمر|مستمره|متوقف|متوقفه|(?:قيد|تحت|جاري|جار) (?:ال)?(?:تعديل|كتابه|تحرير|مراجعه|تدقيق|تنزيل|نشر)(?: (?:ال)?سرد)?)$/;
const isStatusNoise = (text) => STATUS_NOISE.test(normalizeArabic(String(text ?? "").replace(/[-_–—.،,:؛!]+/g, " ")));

const SEPARATED_TAIL = /\s*[/|\\\-–—:،,]+\s*([^/|\\\-–—:،,]*)$/;

/**
 * A novel's title as search results and link previews show it: without the status authors put in it («(مكتملة)»,
 * «/ كاملة», «(قيد التعديل)»), emoji, a leading «رواية» (the title tag adds its own) or stray dots, with tidy spaces
 * inside brackets and quotes. Display only: the stored title and the slug never change. Falls back to the title as
 * stored when nothing readable would be left.
 */
export const displayNovelTitle = (title) => {
  const stored = String(title ?? "").replace(/\s+/g, " ").trim();
  let text = stripDecoration(stored).replace(/\(([^()]*)\)|\[([^[\]]*)\]/g, (group, round, square) =>
    isStatusNoise(round ?? square) ? " " : group
  );
  for (let before = null; before !== text; ) {
    before = text;
    text = text.replace(SEPARATED_TAIL, (tail, words) => (isStatusNoise(words) ? "" : tail));
  }
  text = text
    .trim()
    .replace(/^رواي[ةه](?=[\s(:\-–—"«]|$)\s*[:\-–—]?\s*/u, "")
    .replace(/^\(\s*([^()]+?)\s*\)$/, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/"\s*([^"]*?)\s*"/g, '"$1"')
    .replace(/^[\s.…·•\-–—_~*]+/, "")
    .replace(/[\s.…·•\-–—_~*،,:؛/|]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (countLetters(text)) return text;
  // Nothing but a status («( مكتملة )», «رواية (مكتملة)»): the stored title, tidied; novelPhrase then adds neither a
  // second «رواية» nor a second «كاملة».
  const tidy = stripDecoration(stored).replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  return countLetters(tidy) ? tidy : stored;
};

/** True when the novel's status (the API's `status`) says it is complete. */
export const isCompletedNovel = (status) => status === 1 || /^completed$/i.test(String(status ?? "").trim());

const COMPLETE_NOISE = /^(?:مكتمل|مكتمله|كامل|كامله)$/;
const isCompleteNoise = (text) =>
  COMPLETE_NOISE.test(normalizeArabic(String(text ?? "").replace(/[-_–—.،,:؛!]+/g, " ").trim()));

/** True when the author wrote that the novel is complete into its title: «(مكتملة)», «( كاملة )», «/ كاملة». */
export const titleSaysComplete = (title) => {
  const stored = String(title ?? "").replace(/\s+/g, " ").trim();
  for (const [, round, square] of stored.matchAll(/\(([^()]*)\)|\[([^[\]]*)\]/g)) {
    if (isCompleteNoise(round ?? square)) return true;
  }
  let text = stored;
  for (let before = null; before !== text; ) {
    before = text;
    const tail = text.match(SEPARATED_TAIL);
    if (tail && isCompleteNoise(tail[1])) return true;
    if (tail && isStatusNoise(tail[1])) text = text.slice(0, tail.index);
  }
  return false;
};

/**
 * True when the novel is complete: its status says so, or its author wrote «مكتملة» / «كاملة» into the title (several
 * finished novels still have the status Ongoing, and searches like «رواية … كاملة» reach them).
 */
export const isCompleteNovel = (novel) => isCompletedNovel(novel?.status) || titleSaysComplete(novel?.title);

// «مكتملة»/«كاملة» as a word of the displayed title: what's left of a title that is only a status («( مكتملة )»).
const COMPLETE_WORD = /(?:^|\s)(?:مكتمل|مكتمله|كامل|كامله)(?:\s|$)/;

/**
 * «رواية {title}» and whether to add «كاملة», for titles, descriptions and the download answer: never «رواية رواية»
 * (a title that is only «رواية» and a status), never a second «كاملة» (a title that is only a status keeps it).
 */
const novelPhrase = (novel) => {
  const name = displayNovelTitle(novel?.title);
  const words = normalizeArabic(name.replace(/[()[\]"«»“”]/g, " "));
  return {
    name,
    phrase: /^روايه(?:\s|$)/.test(words) ? name : `رواية ${name}`,
    complete: isCompleteNovel(novel) && !COMPLETE_WORD.test(words),
  };
};

/**
 * A novel page's title tag: «رواية {title}[ كاملة] - قراءة وتحميل | سرد», with «كاملة» only when the novel is
 * complete (its status, or «مكتملة» in its title). «قراءة وتحميل» is true: the novel is read on the site, and the Sard
 * app downloads its chapters for offline reading (never «pdf»: there are no PDF files). No writer: people search for
 * the novel's name, and the account shown is often the uploader's. Too long: without «قراءة وتحميل», then the title cut.
 * novel: the API's novel ({ title, status }).
 */
export const novelTitle = (novel) => {
  const { phrase, complete } = novelPhrase(novel);
  const core = `${phrase}${complete ? " كاملة" : ""}`;
  for (const title of [`${core} - قراءة وتحميل | ${SITE_NAME}`, `${core} | ${SITE_NAME}`]) {
    if (title.length <= TITLE_MAX) return title;
  }
  return `${clip(core, TITLE_MAX - ` | ${SITE_NAME}`.length)} | ${SITE_NAME}`;
};

/**
 * A novel page's meta description: one short sentence (read it on Sard, «كاملة» when complete, «مجاناً» when no chapter
 * is locked, or download it in the app to read offline), then as much of the summary as fits in about 160 characters.
 * No writer (see novelTitle). novel: the API's novel ({ title, status, summary }); free: every published chapter is free.
 */
// A summary with at least this many letters leads the description; a shorter one follows the reading sentence.
const SUMMARY_LEAD_MIN_LETTERS = 60;

/**
 * A novel page's meta description. The novel's own summary comes first: the title tag already says «رواية … كاملة -
 * قراءة وتحميل», phones show only the first ~120 characters, and the same opening on every novel is the templated
 * metadata the claude-seo quality gates warn about. A short reading and download sentence for this novel closes it.
 * A summary too short to lead follows the full sentence instead.
 */
export const novelDescription = (novel, { free = false } = {}) => {
  const { phrase, complete } = novelPhrase(novel);
  const summary = plainText(novel?.summary);
  const how = `${complete ? " كاملة" : ""}${free ? " مجاناً" : ""}`;
  if (countLetters(summary) >= SUMMARY_LEAD_MIN_LETTERS) {
    const tail = `اقرأها${how} على سرد أو حمّلها في التطبيق.`;
    return `${clip(summary, DESCRIPTION_MAX - tail.length - 1)} ${tail}`;
  }
  const lead = `اقرأ ${phrase}${how} على سرد، أو حمّلها في التطبيق لتقرأها بدون إنترنت.`;
  return clip(summary ? `${lead} ${summary}` : lead, DESCRIPTION_MAX);
};

/** The words of a novel's download answer that link to the Android app's page. */
export const ANDROID_APP_LINK_TEXT = "تطبيق سرد لأندرويد";

/**
 * The question people search about every novel («… pdf», «تحميل رواية …») and its honest answer, shown on the novel
 * page: Sard has no PDF files; the novel is read on the site and its chapters download in the app for offline reading.
 * appLinkText: the words of the answer to link to /android.
 */
export const novelDownloadFaq = (novel, { free = false } = {}) => {
  const { phrase, complete } = novelPhrase(novel);
  const read = complete
    ? `قراءة ${phrase} كاملة${free ? " مجاناً" : ""}`
    : `قراءة ${phrase}${free ? " مجاناً" : ""} ومتابعة فصولها الجديدة`;
  return {
    question: `هل يمكن تحميل ${phrase} pdf؟`,
    answer: `لا يوفّر سرد ملفات pdf، لكن يمكنك ${read} على موقع سرد، وتحميلها في ${ANDROID_APP_LINK_TEXT} لتقرأها بدون إنترنت.`,
    appLinkText: ANDROID_APP_LINK_TEXT,
  };
};

// ─── Chapters ───

/**
 * A chapter with fewer letters (and digits) than this in all its paragraphs, about ten words, has essentially no text:
 * a placeholder («.» with «..»), an empty test post, a part's title page or a one-line dedication. Its page stays for
 * readers, with noindex. Chosen from the live chapters (2026-12-13): it catches nine, none with more than one click in
 * 90 days. Short announcements are a separate decision (docs/seo/indexing-decisions.md): some of them earn clicks.
 */
export const CHAPTER_MIN_LETTERS = 50;

/**
 * A chapter's paragraphs as a reader sees them, in order, as plain text: text, centered and quoted paragraphs, a
 * picture's caption; a scene break and an empty paragraph give nothing. paragraphs: the API's chapter.paragraphs.
 */
export const chapterTexts = (paragraphs) =>
  (Array.isArray(paragraphs) ? paragraphs : [])
    .slice()
    .sort((a, b) => (a?.orderIndex ?? 0) - (b?.orderIndex ?? 0))
    .map((p) => {
      const kind = String(p?.contentType || "text").toLowerCase();
      if (kind === "break") return "";
      return plainText(kind === "image" ? p?.caption : p?.content);
    })
    .filter(Boolean);

/** True for a chapter whose text is too short to be worth a search result (see CHAPTER_MIN_LETTERS). */
export const isThinChapter = (texts) => countLetters((texts || []).join(" ")) < CHAPTER_MIN_LETTERS;

// Words of the notes authors put before a chapter's story: voting and comment requests, greetings, prayers, bylines,
// apologies for a delay, schedules and accounts. Matched on normalized text (normalizeArabic), in short paragraphs only.
const NOTE_WORDS =
  /تصويت|صوتو|فوت|ڤوت|vote|تفاعل|كومنت|لايك|لا تنسو|لاتنسو|متنسوش|متنساش|ماتنسو|قبل القراءه|قبل ما تقر|مساء الخير|صباح الخير|السلام عليكم|مرحبا|اهلا|صلوا علي|صلو علي|اللهم صل|صلي الله|استغفر|سبحان الله|بقلم|الكاتبه|الكاتب|تاليف|قراءه ممتعه|اتمني|رايكم|انتظروني|البارت القادم|الفصل القادم|البارت الجاي|نزل البارت|بعتذر|اعتذر|اسفه|اسف علي|متاسف|التاخير|sorry|الحمد لله|انستا|instagram|تيك توك|tiktok|تلجرام|telegram|واتباد|wattpad|حسابي|الاكونت/;
const HEADING = /^(?:الفصل|البارت|بارت|الجزء|part|chapter|ch)(?:[\s\d٠-٩:.-]|$)/;
const NOTE_MAX_LETTERS = 200;

/** True for a paragraph that is an author's note, a heading or decoration rather than the story. */
const isAuthorNote = (text, novelName) => {
  const letters = countLetters(text);
  if (letters < 3) return true;
  const plain = normalizeArabic(text);
  if (plain.startsWith("#")) return true;
  const words = plain.replace(/[#_"'«»“”()[\].,،:؛!؟?*~\-–—]+/g, " ").replace(/\s+/g, " ").trim();
  if (novelName && words === normalizeArabic(novelName)) return true;
  if (letters <= 40 && HEADING.test(words)) return true;
  return letters <= NOTE_MAX_LETTERS && NOTE_WORDS.test(plain);
};

/** The chapter's story from its first paragraph that isn't an author's note; "" when there is none. */
const storyText = (texts, novelName) => {
  const start = texts.findIndex((text) => !isAuthorNote(text, novelName));
  return start < 0 ? "" : texts.slice(start).filter((text) => countLetters(text) >= 3).join(" ");
};

/**
 * A chapter page's meta description: «{chapter} من رواية {novel}: {the story's first words}…», skipping the author's
 * notes before the story; no writer (see novelTitle), so more of the chapter's own text fits. A chapter titled with no
 * letters («.») is «الفصل {position}». Locked, or with no story text: «… على سرد.» and the novel's summary (or what the
 * chapter says). novel: the API's novel; title, position (1-based): the chapter's; texts: chapterTexts(chapter.paragraphs).
 */
export const chapterDescription = ({ novel, title, position, texts = [], locked = false }) => {
  const { name, phrase } = novelPhrase(novel);
  const chapterName = stripDecoration(title);
  const label = countLetters(chapterName) ? chapterName : position ? `الفصل ${position}` : "فصل";
  const lead = `${label} من ${phrase}`;
  const story = locked ? "" : storyText(texts, name);
  if (story) return clip(`${lead}: ${story}`, DESCRIPTION_MAX);
  const said = locked ? "" : texts.filter((text) => countLetters(text) >= 3).join(" ");
  return clip(`${lead} على سرد. ${said || plainText(novel?.summary)}`, DESCRIPTION_MAX);
};

/**
 * A chapter page's title tag, as the SEO worker writes it: «{chapter} - {novel} | سرد», the chapter's and the novel's
 * own titles as stored. chapter, novel: the API's ({ title }).
 */
export const chapterPageTitle = ({ chapter, novel }) => `${chapter?.title ?? ""} - ${novel?.title ?? ""} | ${SITE_NAME}`;

/**
 * A BreadcrumbList for a page's trail, as the worker writes it: «سرد» (the home) first, then each { name, url }.
 */
export const breadcrumbListJsonLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ name: SITE_NAME, url: `${SITE_URL}/` }, ...items].map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: item.url,
  })),
});

/** A page directly under the home page as a BreadcrumbList: سرد › {name}, as the worker writes it. path: "/privacy". */
export const pageBreadcrumbJsonLd = (name, path) => breadcrumbListJsonLd([{ name, url: `${SITE_URL}${path}` }]);

/**
 * A chapter page's `Chapter` (schema.org), as the worker writes it. url: the chapter's canonical address; novelUrl: the
 * novel's; position: 1-based in the novel's list (null when it isn't listed); published, modified: ISO times or null.
 * The author's profile link is the account's (novel.author.userName, encoded).
 */
export const chapterJsonLd = ({ chapter, novel, url, novelUrl, position, published, modified }) => {
  const userName = novel?.author?.userName;
  return {
    "@context": "https://schema.org",
    "@type": "Chapter",
    name: chapter?.title,
    url,
    position: position ? position : undefined,
    inLanguage: "ar",
    author: {
      "@type": "Person",
      name: novel?.author?.displayName || "",
      url: userName ? `${SITE_URL}/profile/${encodeURIComponent(userName)}` : undefined,
    },
    isPartOf: { "@type": "Book", name: novel?.title, url: novelUrl },
    isAccessibleForFree: !chapter?.isLocked,
    datePublished: published ?? undefined,
    dateModified: modified ?? undefined,
  };
};

// ─── Text, times and links as the SEO worker reads the API (shared, so the app writes the same values) ───

/** Editor HTML -> plain text lines (never re-emitted as HTML): block ends and <br> become line breaks. */
export const htmlToText = (html) =>
  String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();

/** Plain text (from editor HTML or text) of at most max characters, cut with an ellipsis: the worker's descriptions. */
export const truncate = (text, max) => {
  const clean = htmlToText(text).replace(/\s+/g, " ");
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
};

/** An API time as ISO 8601 in UTC (API times without a zone designator are UTC); undefined without a valid one. */
export const toIso = (value) => {
  if (!value) return undefined;
  const s = String(value);
  const date = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/** The URL when it is an absolute http(s) URL, otherwise null (user-supplied links and pictures). */
export const httpUrl = (value) => {
  const text = String(value || "").trim();
  return /^https?:\/\/[^\s"<>]+$/i.test(text) ? text : null;
};

/** Addresses on the site as the worker links them (slugs and user names percent-encoded). */
export const novelPagePath = (slug) => `/novel/${encodeURIComponent(slug)}`;
export const genrePagePath = (slug) => `/genre/${encodeURIComponent(slug)}`;
export const profilePagePath = (userName) => `/profile/${encodeURIComponent(userName)}`;

// ─── Structured data of the pages the worker renders (the app writes the same blocks) ───

/**
 * A genre page's CollectionPage: the page's novels as an ItemList. label: the genre's Arabic name; url: the page's
 * canonical; totalItems: the genre's novel count; offset: the novels before this page; novels: this page's ({ slug,
 * title }).
 */
export const genreCollectionJsonLd = ({ label, url, description, totalItems, offset = 0, novels = [] }) => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: `روايات ${label}`,
  url,
  description,
  inLanguage: "ar",
  isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/` },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: totalItems,
    itemListElement: novels.map((n, i) => ({
      "@type": "ListItem",
      position: offset + i + 1,
      url: `${SITE_URL}${novelPagePath(n.slug)}`,
      name: n.title,
    })),
  },
});

/** A genre page's trail: سرد › روايات {genre} (its first page). */
export const genreBreadcrumbJsonLd = (label, slug) =>
  breadcrumbListJsonLd([{ name: `روايات ${label}`, url: `${SITE_URL}${genrePagePath(slug)}` }]);

/**
 * A member's profile description: the bio, else for an author «{name} على سرد: {their novels}», else «{name} (@{user})
 * على سرد، …». novelTitles: the titles of their public novels (an author has at least one).
 */
export const profileDescription = ({ name, userName, bio, novelTitles = [] }) =>
  truncate(bio, DESCRIPTION_MAX) ||
  (novelTitles.length
    ? truncate(`${name} على سرد: ${novelTitles.join("، ")}`, DESCRIPTION_MAX)
    : `${name} (@${userName}) على سرد، منصة القراءة والكتابة العربية.`);

/**
 * A member's ProfilePage (Person). user: the API's member (/api/User/{name}); name: the shown name; title: the page's
 * title; url: the profile's canonical; novelCount: their public novels.
 */
export const profilePageJsonLd = ({ user, name, title, url, novelCount }) => {
  const bio = String(user?.userBio || "").trim();
  const sameAs = [user?.facebookUrl, user?.twitterUrl].map(httpUrl).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    name: title,
    inLanguage: "ar",
    dateCreated: toIso(user?.createdAt),
    mainEntity: {
      "@type": "Person",
      name,
      alternateName: `@${user?.userName}`,
      identifier: user?.userName,
      url,
      image: httpUrl(user?.profilePhoto) || undefined,
      description: bio || undefined,
      sameAs: sameAs.length ? sameAs : undefined,
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/FollowAction",
        userInteractionCount: user?.totalFollowers || 0,
      },
      agentInteractionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/WriteAction",
        userInteractionCount: novelCount,
      },
    },
  };
};

/** A novel's average rating (two decimals) once it has reviews, else null. novel: the API's. */
export const novelRating = (novel) =>
  novel?.reviewCount > 0 && novel.totalAverageScore >= 1 ? Math.round(novel.totalAverageScore * 100) / 100 : null;

/**
 * A novel page's Book. url: the novel's canonical; image: its cover (or share image); chapters: its published chapters
 * (the API's list), or null when the list couldn't be read (then isAccessibleForFree is unsaid).
 */
export const novelBookJsonLd = ({ novel, url, image, chapters }) => {
  const userName = novel?.author?.userName;
  const rating = novelRating(novel);
  const free = Boolean(chapters?.length) && chapters.every((c) => !c.isLocked);
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: novel?.title,
    url,
    image,
    author: {
      "@type": "Person",
      name: String(novel?.author?.displayName || "").trim(),
      url: userName ? `${SITE_URL}${profilePagePath(userName)}` : undefined,
    },
    description: novel?.summary || "",
    genre: (novel?.genresList || []).filter((g) => g?.slug).map((g) => translateGenre(g.name)),
    inLanguage: "ar",
    datePublished: toIso(novel?.createdAt),
    dateModified: toIso(novel?.lastUpdatedAt || novel?.createdAt),
    aggregateRating: rating
      ? { "@type": "AggregateRating", ratingValue: rating, bestRating: 5, worstRating: 1, ratingCount: novel.reviewCount }
      : undefined,
    publisher: publisherJsonLd(),
    // Free when no published chapter is locked (early access); unsaid while the chapter list is empty or unknown.
    isAccessibleForFree: chapters?.length ? free : undefined,
  };
};

/** A novel page's trail: سرد › روايات {its first genre} › {novel}. url: the novel's canonical. */
export const novelBreadcrumbJsonLd = (novel, url) => {
  const genre = (novel?.genresList || []).find((g) => g?.slug);
  return breadcrumbListJsonLd([
    ...(genre ? [{ name: `روايات ${translateGenre(genre.name)}`, url: `${SITE_URL}${genrePagePath(genre.slug)}` }] : []),
    { name: novel?.title, url },
  ]);
};

// ─── A novel's wiki (موسوعة الرواية) ───

/** The entries a wiki page lists and names: those with a real name (src/utils/wiki-pages.js). */
export const namedWikiEntries = (entries) => (entries || []).filter((e) => hasRealWikiName(e?.name));

/** A novel wiki's title: «موسوعة رواية {novel} | سرد». novelTitle: the novel's title as stored. */
export const wikiPageTitle = (novelTitle) => `موسوعة رواية ${novelTitle} | ${SITE_NAME}`;

/**
 * A novel wiki's description: «موسوعة رواية {novel} على سرد: {entry names}. {the first short description of 20+
 * letters}», cut at 160 characters. entries: namedWikiEntries of the wiki's first page (the worker reads 100).
 */
export const wikiPageDescription = (novelTitle, entries) => {
  const names = entries.map((e) => e.name.trim());
  const firstLine = entries.map((e) => (e.shortDescription || "").trim()).find((line) => countLetters(line) >= 20);
  return truncate(
    entries.length
      ? `موسوعة رواية ${novelTitle} على سرد: ${names.join("، ")}.${firstLine ? ` ${firstLine}` : ""}`
      : `موسوعة رواية ${novelTitle} على سرد.`,
    DESCRIPTION_MAX
  );
};

/**
 * A novel wiki's CollectionPage (its entries as an ItemList) and trail (سرد › {novel} › موسوعة الرواية). url: the wiki's
 * address (the novel's id in lower case); novelUrl: the novel's canonical; entries: namedWikiEntries.
 */
export const wikiJsonLd = ({ novelTitle, novelUrl, url, description, entries }) => [
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `موسوعة رواية ${novelTitle}`,
    url,
    description,
    inLanguage: "ar",
    about: { "@type": "Book", name: novelTitle, url: novelUrl },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: entries.length,
      itemListElement: entries.map((e, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${url}/${e.id}`,
        name: e.name.trim(),
      })),
    },
  },
  breadcrumbListJsonLd([
    { name: novelTitle, url: novelUrl },
    { name: "موسوعة الرواية", url },
  ]),
];

/** A wiki entry's name as its page shows it: a placeholder name («.») reads «مدخل بلا اسم». */
export const wikiEntryName = (entity) => (hasRealWikiName(entity?.name) ? entity.name.trim() : "مدخل بلا اسم");

/** A wiki entry's title: «{name} - موسوعة رواية {novel} | سرد». */
export const wikiEntryTitle = (name, novelTitle) => `${name} - موسوعة رواية ${novelTitle} | ${SITE_NAME}`;

/** A wiki entry's description: its short description, else its text, else «{name} في موسوعة رواية {novel} على سرد.». */
export const wikiEntryDescription = (entity, name, novelTitle) =>
  truncate(
    String(entity?.shortDescription || "").trim() || entity?.description || `${name} في موسوعة رواية ${novelTitle} على سرد.`,
    DESCRIPTION_MAX
  );

/**
 * A wiki entry's Article and trail (سرد › {novel} › موسوعة الرواية › {entry}). url: the entry's address; wikiUrl: the
 * wiki's; novelUrl: the novel's canonical; image: the entry's picture (httpUrl) or null.
 */
export const wikiEntryJsonLd = ({ entity, name, novelTitle, novelUrl, wikiUrl, url, image }) => {
  const shortDescription = String(entity?.shortDescription || "").trim();
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: truncate(`${name} - موسوعة رواية ${novelTitle}`, 110),
      url,
      description: truncate(shortDescription || entity?.description, DESCRIPTION_MAX) || undefined,
      image: image || undefined,
      inLanguage: "ar",
      datePublished: toIso(entity?.createdAt),
      dateModified: toIso(entity?.updatedAt || entity?.createdAt),
      about: { "@type": "Thing", name, description: shortDescription || undefined },
      isPartOf: { "@type": "Book", name: novelTitle, url: novelUrl },
    },
    breadcrumbListJsonLd([
      { name: novelTitle, url: novelUrl },
      { name: "موسوعة الرواية", url: wikiUrl },
      { name, url },
    ]),
  ];
};
