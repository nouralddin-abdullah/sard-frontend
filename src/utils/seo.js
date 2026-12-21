// Page titles and descriptions shared by the web app and the SEO worker (cloudflare-worker/seo-worker.js), which serves
// the same pages to crawlers as plain HTML. Keep this module free of browser APIs.

import { SOCIAL_ACCOUNTS } from "../constants/social.js";
import { GENRE_PAGES } from "../content/genre-pages.js";
import { normalizeArabic, stripDecoration } from "./arabic-text.js";
import { proxiedCoverUrl } from "./cover-image.js";
import { GENRES } from "./genreSections.js";
import { translateGenre } from "./translate-genre.js";
import { SITE_URL } from "./site-url.js";
import { countLetters, hasRealWikiName } from "./wiki-pages.js";

export { SITE_URL };
export const SITE_NAME = "سرد";
export const SITE_TITLE = "سرد - منصة القراءة والكتابة العربية";
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og-default.jpg`;
export const SITE_LOGO = { url: `${SITE_URL}/logo.png`, width: 512, height: 512 };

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
/** «روايات رومانسية», «روايات خيال علمي»: how a genre's novels are named in its titles and headings. */
export const genrePhrase = (genre) => genreTexts(genre)?.phrase ?? `روايات ${genre}`;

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

/** How many of the genre's newest novels a genre page offers («أحدث روايات …»), before those it lists already. */
export const NEWEST_GENRE_LINKS = 6;

/**
 * The genre's newest novels that a genre page shows under «أحدث روايات …»: the first NEWEST_GENRE_LINKS of `newest`
 * (the genre's novels with a published chapter, newest first by when they were created), without those the page lists
 * already (`listed`), so the same novel isn't offered twice. The worker takes `newest` from its catalog, the app from
 * GET /api/search/novels?genres={slug}&withChapters=true&sortBy=Newest; both are ordered by the novel's creation date.
 */
export const newestNotListed = (newest, listed) => {
  const shown = new Set((listed || []).map((n) => String(n?.id ?? "").toLowerCase()));
  return (newest || []).slice(0, NEWEST_GENRE_LINKS).filter((n) => !shown.has(String(n?.id ?? "").toLowerCase()));
};

/** How many complete novels a genre's first page offers under genreCompleteHeading. */
export const GENRE_COMPLETE_LINKS = 8;
/**
 * How many complete novels are asked for: room for GENRE_COMPLETE_LINKS after leaving out the 20 the first page lists
 * (the web app's and the worker's page size), which are often the genre's most read complete novels themselves.
 */
export const GENRE_COMPLETE_ASKED = 28;

/**
 * The heading of a genre's complete novels on its first page: «روايات رومانسية مكتملة على سرد». The novels are the
 * API's (genreCompleteQuery: the novels marked complete, most read first), less those the page lists (completeNotListed),
 * in the worker and the app alike.
 */
export const genreCompleteHeading = (genre) => `${genrePhrase(genre)} مكتملة على سرد`;

/** The query string of that request (the worker's and the app's): GET /api/genre/{slug}/novels?{query}. */
export const genreCompleteQuery = () => `PageNumber=1&PageSize=${GENRE_COMPLETE_ASKED}&Sorting=popular&IsCompleted=true`;

/**
 * The complete novels a genre's first page shows under genreCompleteHeading: the first GENRE_COMPLETE_LINKS with a slug
 * of `complete` (the items of genreCompleteQuery's answer, in its order) that the page doesn't list already (`listed`:
 * its grid), so a novel isn't offered twice. Fewer when there aren't more; none hides the shelf.
 */
export const completeNotListed = (complete, listed) => {
  const shown = new Set((listed || []).map((n) => String(n?.id ?? "").toLowerCase()));
  return (complete || [])
    .filter((n) => n?.slug && !shown.has(String(n.id ?? "").toLowerCase()))
    .slice(0, GENRE_COMPLETE_LINKS);
};

/** How many novels the sentence about a genre's most read novels names. */
export const GENRE_MOST_READ = 3;

/**
 * The sentence after a genre's intro on its first page, naming its most read novels with links: «أكثر روايات رومانسية
 * قراءة على سرد: «A» و«B» و«C».», made when the page is made from the genre's novels as the API orders them by reads
 * (`popular`: the first page of GET /api/genre/{slug}/novels?Sorting=popular, which the page lists anyway). The first
 * GENRE_MOST_READ with reads, a title and a published chapter, by their displayed titles; null when there is none. A
 * novel without chapters stays in the page's list, but it is noindex and there is nothing to read in it. The list
 * doesn't send `chapterCount`: the worker adds it from its catalog, and a novel whose count isn't known counts as read
 * (as in isIndexableProfile). src/content/genre-pages.js never names a novel: this sentence does, from live data.
 * Returns { lead, novels: [{ slug, title }] }; the page writes lead, then each title in «» as a link to the novel,
 * joined with « و», then a full stop.
 */
export const genreMostRead = (genre, popular) => {
  const novels = (popular || [])
    .filter((n) => Number(n?.totalViews) > 0 && n?.slug && displayNovelTitle(n.title) && Number(n.chapterCount ?? 1) > 0)
    .slice(0, GENRE_MOST_READ)
    .map((n) => ({ slug: n.slug, title: displayNovelTitle(n.title) }));
  return novels.length ? { lead: `أكثر ${genrePhrase(genre)} قراءة على سرد: `, novels } : null;
};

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
 * Google Play listing of the app (com.sardnovels.app) and the official social accounts (src/constants/social.js), which
 * the site links in its footer and on /about.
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
  sameAs: [ANDROID_APP_LISTING, ...SOCIAL_ACCOUNTS.map((account) => account.url)],
});

/** «عن سرد»: the name of /about where crawler pages link it (the app's footer calls it the same). */
export const ABOUT_PAGE_NAME = "عن سرد";

/**
 * /about as an AboutPage of the site, about the organization behind it: the home page's Organization (same @id), in
 * full, so the page says on its own who runs Sard. The app's /about and the worker's write the same block.
 */
export const aboutPageJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": `${SITE_URL}/about#webpage`,
  url: `${SITE_URL}/about`,
  name: ABOUT_PAGE_NAME,
  description: LANDING_DESCRIPTION,
  inLanguage: "ar",
  isPartOf: { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/` },
  mainEntity: { ...organizationJsonLd(), "@context": undefined },
});

/** Plain text of at most max characters, cut at a word with an ellipsis. */
export const clip = (text, max = 160) => {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
};

/** Common character references of editor HTML, decoded (&amp; last, so «&amp;lt;» stays «&lt;»). */
const decodeEntities = (text) =>
  text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&");

/**
 * Editor HTML or plain text -> plain text that keeps its lines: a <br>, a block's end or a line break starts a new
 * line, other tags become spaces, spaces are collapsed within each line, and empty lines are dropped.
 */
const plainLines = (html) =>
  decodeEntities(
    String(html ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|h[1-6]|li|blockquote)>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
  )
    .split(/\r?\n/)
    // Each run of whitespace as one space: only the runs that aren't one already are replaced (a long chapter has
    // thousands of single spaces, and replacing each was most of the work).
    .map((line) => line.replace(/\s\s+|[^\S ]/g, " ").trim())
    .filter(Boolean)
    .join("\n");

// Markdown that authors type into summaries (the summary is shown as plain text): a heading's «#», emphasis («**»,
// «__»), list markers, and hashtags. A line of hashtags or a run of two or more is a tag list and goes; a lone hashtag
// in a sentence keeps its words («#جنون_العقلاء» -> «جنون العقلاء»).
const MARKDOWN_HEADING = /^\s{0,3}#{1,6}(?=\s|$)\s*/;
const HASHTAG_LINE = /^(?:#[^\s#]+\s*)+$/u;
const HASHTAG_RUN = /(?:^|\s)#[^\s#]+(?:\s+#[^\s#]+)+(?=\s|$)/gu;
const HASHTAG = /(^|\s)#([^\s#]+)/gu;

// The writer's credit in a summary («تأليف: …», «رواية عربية بقلم …», «بقلم :سيد عرب فى زمن…»): no writer in titles or
// descriptions (the owner's rule; the account is often an uploader). A short line that credits someone goes; inside a
// longer line, «بقلم» or «تأليف:» and the two words after it.
const CREDIT_HINT = /بقلم|تأليف|تاليف|الكاتب|إعداد|اعداد/;
const CREDIT_WORDS = /(?:^|[^\p{L}])(?:بقلم|بقلمي|تاليف|الكاتبه|الكاتب|اعداد)(?=$|[^\p{L}])/u;
const isCreditLine = (line) => {
  if (!CREDIT_HINT.test(line)) return false;
  const plain = normalizeArabic(line);
  return countLetters(plain) <= 60 && CREDIT_WORDS.test(plain);
};
const INLINE_CREDIT = /(?:بقلمي?|تأليف\s*:|تاليف\s*:)\s*[:/]?\s*[^\s.،,:]+(?:\s+[^\s.،,:]+)?/gu;
const MARKDOWN_HINT = /[#*_]|^\s*(?:[-+]|\d+[.)])\s/;
const HAS_LETTER = /[\p{L}\p{N}]/u;

/** One line of a summary without its Markdown, hashtags and inline credit (summaryText). */
const summaryLine = (line) => {
  let text = line;
  if (MARKDOWN_HINT.test(text)) {
    text = text
      .replace(MARKDOWN_HEADING, "")
      .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, "$2")
      .replace(/(^|[\s(«"])\*(?=\S)([^*]+?)(?<=\S)\*(?=$|[\s.,،:؛!؟?)»"])/g, "$1$2")
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
      .replace(HASHTAG_LINE, "")
      .replace(HASHTAG_RUN, " ")
      .replace(HASHTAG, (_, before, tag) => `${before}${tag.replace(/_+/g, " ")}`)
      .replace(/\*{2,}|(?<![\p{L}\p{N}])_{2,}|_{2,}(?![\p{L}\p{N}])/gu, " ");
  }
  if (CREDIT_HINT.test(text)) text = text.replace(INLINE_CREDIT, " ");
  return text.replace(/\s+/g, " ").trim();
};

// A summary that has anything summaryText takes out: HTML, Markdown or hashtag marks, a credit, a list marker, or a line of
// only dots or dashes. Most summaries have none, and then the cheap path gives the same text.
const SUMMARY_CLEANUP = /[#*_<]|بقلم|تأليف|تاليف|الكاتب|إعداد|اعداد|^\s*(?:[-+]|\d+[.)])\s|^[^\S\n]*[^\p{L}\p{N}\s][^\p{L}\p{N}\n]*$/mu;

/**
 * A novel's summary as plain text for its descriptions and lists: no HTML, no Markdown heading markers or emphasis, no
 * tag lists of hashtags (a lone hashtag keeps its words), no writer's credit, one line.
 */
export const summaryText = (summary) => {
  const text = String(summary ?? "");
  if (!SUMMARY_CLEANUP.test(text)) {
    return decodeEntities(text.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  }
  return plainLines(text)
    .split("\n")
    .filter((line) => !isCreditLine(line))
    .map(summaryLine)
    .filter((line) => HAS_LETTER.test(line))
    .join(" ");
};

/**
 * The start of a novel's summary in a list (the worker's home, genre and profile lists): at most max characters, cut
 * with an ellipsis, as truncate gives it, and cleaned by summaryText when the summary has anything to take out.
 */
export const listSummary = (summary, max = 200) => {
  if (!SUMMARY_CLEANUP.test(String(summary ?? ""))) return truncate(summary, max);
  const clean = summaryText(summary);
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
};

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
  const summary = summaryText(novel?.summary);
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
 * picture's caption; a scene break and an empty paragraph give nothing. A paragraph's own line breaks (<br>) stay as
 * "\n": an author's note and the story's first sentence are often lines of one paragraph. paragraphs: the API's
 * chapter.paragraphs.
 */
export const chapterTexts = (paragraphs) =>
  (Array.isArray(paragraphs) ? paragraphs : [])
    .slice()
    .sort((a, b) => (a?.orderIndex ?? 0) - (b?.orderIndex ?? 0))
    .map((p) => {
      const kind = String(p?.contentType || "text").toLowerCase();
      if (kind === "break") return "";
      return plainLines(kind === "image" ? p?.caption : p?.content);
    })
    .filter(Boolean);

/** True for a chapter whose text is too short to be worth a search result (see CHAPTER_MIN_LETTERS). */
export const isThinChapter = (texts) => {
  // Paragraph by paragraph, stopping once there are enough: a long chapter needn't be counted to its end.
  let letters = 0;
  for (const text of texts || []) {
    letters += countLetters(text, CHAPTER_MIN_LETTERS - letters);
    if (letters >= CHAPTER_MIN_LETTERS) return false;
  }
  return true;
};

// The notes authors put before a chapter's story, matched line by line on normalized text (normalizeArabic: no
// tashkeel or tatweel, ة -> ه, ى -> ي, ﷺ spelled out), in lines of at most NOTE_MAX_LETTERS letters: voting and comment
// requests, greetings, prayers and Quran quotes, bylines, apologies, schedules, accounts, hashtags. Words a story uses
// in other forms are matched as whole words only («تفاعل», not «تتفاعل»; «انشره», not «فأنشرها»; «صل عليه», not
// «حصل عليه»; «vote», not «devoted»). A note only counts before the story starts: once it has, the chapter's text is
// taken as it is (a verse, a prayer or an account a character mentions is the story's).
const NOTE_WORDS =
  /تصويت|صوتو|كومنت|متنسوش|متنساش|ماتنسو|ما تنسو|لا تنسو|لاتنسو|قبل القراءه|قبل ما تقر|قراءه ممتعه|الصلاه علي النبي|الصلاه والسلام علي|اللهم صل|صلي الله عليه|اذكروا الله|اذكرو الله|قال تعالي|قوله تعالي|قال رسول الله|لا اله الا انت سبحانك|انستگرام|انستجرام|انستقرام|انستغرام|instagram|تيك توك|تيكتوك|tiktok|تلجرام|تليجرام|تيليجرام|telegram|واتباد|wattpad|الاكونت|مساء الخير|صباح الخير|السلام عليكم|استغفر|سبحان الله|بقلم|الكاتبه|تاليف|اتمني|رايكم|انتظروني|البارت القادم|الفصل القادم|البارت الجاي|نزل البارت|نزل الفصل|انزل الفصل|انزل فصل|بعتذر|اسف علي|متاسف|التاخير|sorry|الحمد لله|دعواتكم|ادعولي|ادعو لي|اعلان ممول|رمضانكم|رمضان كريم|رمضان مبارك|كل عام وانتم|كل سنه وانتم|عيدكم|عيد مبارك|انشر الفصل|انشر البارت|قبل البدا|قبل البدء|قبل ما نبدا|قبل منبدا|ملحوظه|ملاحظه مهمه|تنويه|مستنياكم|مستنيينكم|دمتم/;
const WHOLE = (words) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})(?=$|[^\\p{L}\\p{N}])`, "u");
const NOTE_TOKENS = WHOLE(
  "صلوا علي|صلو علي|صل علي النبي|صل عليه|الفوت|فوت|ڤوت|لايك|لايكات|التفاعل|تفاعل|تفاعلكم|تفاعلوا|بتفاعل|انشره|اهلا|مرحبا|اعتذر|اسفه|حسابي|الكاتب|الانستا|انستا|النت|الانترنت|insta|vote|votes|voting"
);
// What authors write last, right before the story: the request to pray on the Prophet, to vote or comment, «قراءة
// ممتعة». Everything before the last such line near the start is the preface (afterPreface).
const PREFACE_END = WHOLE(
  "صلوا علي|صلو علي|الصلاه علي النبي|اذكروا الله|اذكرو الله|تصويت|بتصويت|التصويت|تصويتكم|متنسوش|متنساش|لا تنسو|لا تنسوا|لاتنسو|لاتنسوا|ماتنسو|ماتنسوا|قراءه ممتعه|قبل القراءه"
);
// A line that opens with a Quran bracket or the ornament that marks a verse or a prayer (normalizeArabic drops ۞, so
// the line as written). Old books also use ﴿ ﴾ as quotation marks inside their text: only a line that starts with one.
const NOTE_MARKS = /^[\s"'«“‏(]*[۞﴿]/;
// A hashtag (not «#12»), and an account written alone on its line («@writer.name»).
const HASHTAG_WORD = /(?:^|\s)#[^\s#\d]/;
const ACCOUNT_LINE = /^@[\p{L}\p{N}._]+$/u;
const ARABIC_LETTER = /[ء-يٮ-ۓۺ-ۿ]/;
const HEADING = /^(?:الفصل|البارت|بارت|الجزء|المقدمه|مقدمه|part|chapter|ch)(?:[\s\d٠-٩:.-]|$)/;
// A byline line: «بقلم إيمان نصر», «بقلم: …».
const BYLINE = /^بقلم(?:\s|:|$)/;
const NOTE_MAX_LETTERS = 200;
// A preface ends near the start: its last line comes before this many letters of the chapter.
const PREFACE_MAX_LETTERS = 400;
const PREFACE_END_MAX_LETTERS = 100;
// A story shorter than this is no story to describe the chapter with (a sign-off, a line left after the notes).
const STORY_MIN_LETTERS = 40;

// A long line is judged from its start where its start decides (the worker has 10 ms per request, and a chapter can be
// one paragraph of 90,000 characters): the line cut just before its first whitespace at or after HEAD_CHARS. Nothing
// joins across whitespace in normalizeArabic (NFKC composes no character with one before a space; the other steps
// work character by character), so the letters of the normalized start are a lower bound of the line's, and the
// normalized line starts as the normalized start does.
const HEAD_CHARS = 1000;
const WHITESPACE = /\s/g;
const headOf = (line) => {
  if (line.length <= HEAD_CHARS) return line;
  WHITESPACE.lastIndex = HEAD_CHARS;
  const space = WHITESPACE.exec(line);
  return space ? line.slice(0, space.index) : line;
};

/** min(letters of normalizeArabic(text), cap): from the text's start (headOf) when that has `cap` already. */
const lettersUpTo = (text, cap) => {
  const head = headOf(text);
  if (head !== text && countLetters(normalizeArabic(head), cap) >= cap) return cap;
  return countLetters(normalizeArabic(text), cap);
};

/** Words of a line for comparing it with a title: normalized, punctuation and hashtag marks as spaces. */
const titleWords = (text) =>
  normalizeArabic(text)
    .replace(/[#_"'«»“”()[\].,،:؛!؟?*~|/\\\-–—]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * True when a line is an author's note, a heading or decoration rather than the story. context: the normalized words of
 * the novel's displayed name and the chapter's title (lines that repeat them), the account's name as a whole-word
 * pattern (`writer`: a short line with it is a byline or a sign-off), whether the chapter is in Arabic, and `longest`:
 * the most letters a line can have and still be a note (NOTE_MAX_LETTERS, or a title's letters when more).
 */
const isNoteLine = (line, context) => {
  const head = headOf(line);
  if (head !== line) {
    // A line with more letters than any rule below looks at, which doesn't start with «#» or «@» (titleWords keeps the
    // letters, so it can't repeat a title either): the story, whatever follows its start.
    const start = normalizeArabic(head);
    if (start[0] !== "#" && start[0] !== "@" && countLetters(start, context.longest + 1) > context.longest) return false;
  }
  const plain = normalizeArabic(line);
  const letters = countLetters(plain);
  if (letters < 3) return true;
  if (/^#(?!\d)/.test(plain) || ACCOUNT_LINE.test(plain)) return true;
  if (letters <= NOTE_MAX_LETTERS) {
    if (NOTE_MARKS.test(line) || HASHTAG_WORD.test(plain) || BYLINE.test(plain)) return true;
    if (NOTE_WORDS.test(plain) || NOTE_TOKENS.test(plain)) return true;
  }
  if (letters <= 40 && context.writer?.test(plain)) return true;
  const words = titleWords(plain);
  if (context.titles.includes(words)) return true;
  // A heading, or in an Arabic chapter a short line in another script («Part 1», «开始吧»).
  return letters <= 40 && (HEADING.test(words) || (context.arabic && !ARABIC_LETTER.test(plain)));
};

const ARABIC_SAMPLE = 2000;

/** True when most letters of the chapter's first 2,000 characters are Arabic (a few novels on Sard are in English). */
const isArabicText = (texts) => {
  // texts.join(" ").slice(0, ARABIC_SAMPLE), joining only as far as the sample reaches.
  let sample = "";
  for (let i = 0; i < texts.length && sample.length < ARABIC_SAMPLE; i += 1) sample += `${i ? " " : ""}${texts[i] ?? ""}`;
  sample = sample.slice(0, ARABIC_SAMPLE);
  const letters = countLetters(sample);
  return letters > 0 && (sample.match(new RegExp(ARABIC_LETTER.source, "g"))?.length ?? 0) * 2 >= letters;
};

/**
 * The chapter's lines, each with whether it is a note (isNoteLine). A short paragraph (at most NOTE_MAX_LETTERS letters)
 * that is a note as a whole makes each of its lines one too: a greeting, a verse or a quote written over several lines
 * is one note, though only one of its lines has the words. A longer paragraph is judged line by line. `note(i)` judges
 * line i when first asked (and its paragraph as a whole, once): a description needs the lines up to the story's start
 * only, and the regular expressions are most of a chapter page's work (the worker has 10 ms per request).
 */
const chapterLines = (texts, context) => {
  const lines = [];
  for (const text of texts) {
    const own = String(text).split("\n").map((line) => line.trim()).filter(Boolean);
    const paragraph = { own, whole: undefined };
    for (const line of own) lines.push({ line, paragraph });
  }
  const wholeNote = (paragraph) => {
    if (paragraph.whole === undefined) {
      const { own } = paragraph;
      if (own.length > 1) {
        const joined = own.join(" ");
        paragraph.whole = lettersUpTo(joined, NOTE_MAX_LETTERS + 1) <= NOTE_MAX_LETTERS && isNoteLine(joined, context);
      } else {
        paragraph.whole = false;
      }
    }
    return paragraph.whole;
  };
  const notes = [];
  const note = (i) => (notes[i] ??= wholeNote(lines[i].paragraph) || isNoteLine(lines[i].line, context));
  return { lines, note };
};

/**
 * Where the story can start: after the last line that ends an author's preface (PREFACE_END: the prayer, voting or
 * reading request authors write right before the story) within the chapter's first PREFACE_MAX_LETTERS
 * letters, so an epigraph or a quote inside the preface goes with it; 0 when there is none.
 */
const afterPreface = (lines) => {
  let seen = 0;
  let after = 0;
  for (let i = 0; i < lines.length && seen <= PREFACE_MAX_LETTERS; i++) {
    // Counted up to the first letter past PREFACE_MAX_LETTERS: the loop ends there whatever the rest of the line holds.
    const letters = lettersUpTo(lines[i].line, PREFACE_MAX_LETTERS + 1);
    if (letters <= PREFACE_END_MAX_LETTERS && PREFACE_END.test(normalizeArabic(lines[i].line))) after = i + 1;
    seen += letters;
  }
  return after;
};

// A story line longer than this is cut here in the story when its start already has more than DESCRIPTION_MAX
// characters with spaces collapsed (STORY_PIECE_MIN: two to spare for a space clip may trim at either end): clip shows
// the description's first DESCRIPTION_MAX characters only, and reads nothing after them.
const STORY_PIECE = 2 * DESCRIPTION_MAX;
const STORY_PIECE_MIN = DESCRIPTION_MAX + 3;

/**
 * The chapter's story: from its first line after the preface (afterPreface) that isn't a note, to its end, without a
 * short line that names the account (a byline or a sign-off: no writer in descriptions); "" when there is none, or when
 * it is under STORY_MIN_LETTERS letters. Only as much as the description can show (clip): its lines until it has
 * DESCRIPTION_MAX characters and STORY_MIN_LETTERS letters, and a long line's start.
 */
const storyText = (texts, { novelName, chapterTitle, writer }) => {
  const names = [novelName, novelName && `رواية ${novelName}`, chapterTitle];
  const writerWords = titleWords(writer ?? "");
  const titles = names.map(titleWords).filter(Boolean);
  const context = {
    titles,
    writer: countLetters(writerWords) >= 3 ? WHOLE(writerWords.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) : null,
    arabic: isArabicText(texts),
    longest: Math.max(NOTE_MAX_LETTERS, ...titles.map((title) => countLetters(title))),
  };
  const { lines, note } = chapterLines(texts, context);
  const from = afterPreface(lines);
  let start = from;
  while (start < lines.length && note(start)) start += 1;
  if (start >= lines.length) return "";
  // The story's lines, until the description has all it can show (DESCRIPTION_MAX characters, once there are
  // STORY_MIN_LETTERS letters): it is cut there anyway (clip), and the rest of a long chapter needn't be read. A line's
  // letters are counted up to one past STORY_MIN_LETTERS, all the rules below need.
  const story = [];
  let length = -1;
  let letters = 0;
  for (let i = start; i < lines.length && !(length >= DESCRIPTION_MAX && letters >= STORY_MIN_LETTERS); i += 1) {
    const { line } = lines[i];
    const lineLetters = lettersUpTo(line, STORY_MIN_LETTERS + 1);
    if (lineLetters < 3 || (lineLetters <= 40 && context.writer?.test(normalizeArabic(line)))) continue;
    // A long line's start when that already fills the description (clip then reads nothing after it), else the line.
    const piece = line.length > STORY_PIECE ? line.slice(0, STORY_PIECE) : line;
    let spaced = piece.replace(/\s+/g, " ");
    const cut = piece !== line && spaced.length >= STORY_PIECE_MIN;
    if (piece !== line && !cut) spaced = line.replace(/\s+/g, " ");
    story.push(cut ? piece : line);
    length += 1 + spaced.length;
    letters += lineLetters;
  }
  return letters >= STORY_MIN_LETTERS ? story.join(" ") : "";
};

// A locked chapter's page, in a sentence, and what a subscription does: one payment opens every locked chapter of the
// novel (src/content/earnings-page.js has the sources). It never says this chapter needs one: most open for everyone
// after some days, which moves no lastmod, so a search result may show the old text until the next crawl.
const LOCKED_CHAPTER = "فصل ضمن الوصول المبكر على سرد.";
const LOCKED_CHAPTER_MORE = "اشتراك واحد يفتح فصول الرواية المقفلة كلها.";

/**
 * A locked chapter's meta description: «{chapter} من رواية {novel}: فصل ضمن الوصول المبكر على سرد. اشتراك …», with
 * the second sentence when there is room for all of it. The chapter and the novel (`lead`) are cut before the
 * sentence is, so it always says what the page is.
 */
const lockedDescription = (lead) => {
  const short = `${clip(lead, DESCRIPTION_MAX - LOCKED_CHAPTER.length - 2)}: ${LOCKED_CHAPTER}`;
  const full = `${short} ${LOCKED_CHAPTER_MORE}`;
  return full.length <= DESCRIPTION_MAX ? full : short;
};

/**
 * A chapter page's meta description: «{chapter} من رواية {novel}: {the story's first words}…», skipping the author's
 * notes before the story (storyText); no writer (see novelTitle): a line naming the account is left out too. A chapter
 * titled with no letters («.») is «الفصل {position}». Without a story to quote (only notes, or a few words): «… على
 * سرد.» and the novel's summary. Locked (early access): nothing of its text, and not the summary, which is the novel
 * page's own description, but what the page is (lockedDescription). novel: the API's novel; title, position (1-based):
 * the chapter's; texts: chapterTexts(chapter.paragraphs).
 */
export const chapterDescription = ({ novel, title, position, texts = [], locked = false }) => {
  const { name, phrase } = novelPhrase(novel);
  const chapterName = stripDecoration(title);
  const label = countLetters(chapterName) ? chapterName : position ? `الفصل ${position}` : "فصل";
  const lead = `${label} من ${phrase}`;
  if (locked) return lockedDescription(lead);
  const writer = stripDecoration(novel?.author?.displayName);
  const story = storyText(texts, { novelName: name, chapterTitle: chapterName, writer });
  if (story) return clip(`${lead}: ${story}`, DESCRIPTION_MAX);
  return clip(`${lead} على سرد. ${summaryText(novel?.summary)}`, DESCRIPTION_MAX);
};

/**
 * A chapter page's title tag, as the SEO worker writes it: «{chapter} - {novel} | سرد», the chapter's title as stored
 * and the novel's as search results show it (displayNovelTitle: no «( مكتملة )» or «( جاري تعديل السرد )» in it).
 * chapter, novel: the API's ({ title }).
 */
export const chapterPageTitle = ({ chapter, novel }) =>
  `${chapter?.title ?? ""} - ${displayNovelTitle(novel?.title)} | ${SITE_NAME}`;

/** How many novels a chapter's «روايات مشابهة» links, at its end. */
export const CHAPTER_SIMILAR_LINKS = 3;

/** FNV-1a of a text: a stable number for a chapter id, the same in the worker and the app. */
const fnv1a = (text) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
};

/**
 * The novels a chapter's «روايات مشابهة» links: CHAPTER_SIMILAR_LINKS in a row from the novel page's own «روايات مشابهة»
 * (`similar`, in its order), starting at a place the chapter's id picks (and going round to the start), so a novel's
 * chapters spread their links over the whole list rather than all naming its first three. All of them when there are
 * no more.
 */
export const chapterSimilarNovels = (similar, chapterId, count = CHAPTER_SIMILAR_LINKS) => {
  const list = Array.isArray(similar) ? similar.filter(Boolean) : [];
  if (list.length <= count) return list;
  const start = fnv1a(String(chapterId ?? "").toLowerCase()) % list.length;
  return Array.from({ length: count }, (_, i) => list[(start + i) % list.length]);
};

// ─── The novel page's shelves of other novels, and the chapter's «روايات مشابهة» from them ───
// One rule and one pair of requests for the app's novel page (NovelShelves), its reader (ReaderSimilarNovels) and the
// SEO worker's chapter page, so a crawler and a reader see the same novels.

/** How many novels each shelf shows. */
export const AUTHOR_SHELF_SIZE = 12;
export const SIMILAR_SHELF_SIZE = 6;
/** Recommendations asked for: room for the six once the author's own and those without chapters are left out. */
export const RECOMMENDATIONS = 12;
/** One page holds every novel of an account (the busiest had 6 on 2026-12-14). */
export const AUTHOR_WORKS_PAGE_SIZE = 50;

/** The recommendations request (the backend's NovelRecommendationService: ordered by similarity, the same answer for hours). */
export const recommendationsPath = (novelId, count = RECOMMENDATIONS) => `/api/novel/${novelId}/recommendations?count=${count}`;

/** The account's published novels, newest first (public: no token): items of GET /api/myworks/user/{authorId}. */
export const authorWorksPath = (authorId) => `/api/myworks/user/${authorId}?pageNumber=1&pageSize=${AUTHOR_WORKS_PAGE_SIZE}`;

const sameNovelId = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/** A novel worth a link: a slug, a title, a published chapter, not a draft. */
const readable = (novel) =>
  Boolean(novel?.slug) && String(novel?.title ?? "").trim() !== "" && Number(novel?.chapterCount) > 0 && !novel?.isDraft;

/**
 * «روايات أخرى نشرها …»: the account's other novels with a chapter to read, in the API's order (newest first), up to
 * 12. works: the items of authorWorksPath.
 */
export const authorShelf = (works, novel, max = AUTHOR_SHELF_SIZE) =>
  (Array.isArray(works) ? works : []).filter((work) => readable(work) && !sameNovelId(work.id, novel?.id)).slice(0, max);

/**
 * «روايات مشابهة»: recommended novels with a chapter to read, never the novel itself nor one already on the author's
 * shelf, up to 6. recommendations: the answer of recommendationsPath.
 */
export const similarShelf = (recommendations, novel, authorNovels = [], max = SIMILAR_SHELF_SIZE) => {
  const taken = new Set([novel?.id, ...authorNovels.map((work) => work.id)].map((id) => String(id ?? "").toLowerCase()));
  return (Array.isArray(recommendations) ? recommendations : [])
    .filter((item) => readable(item) && !taken.has(String(item.id ?? "").toLowerCase()))
    .slice(0, max);
};

/**
 * A chapter's «روايات مشابهة», in the reader (ReaderSimilarNovels) and on the SEO worker's chapter page alike: the novel
 * page's «روايات مشابهة» (similarShelf, without the account's novels: authorShelf) and CHAPTER_SIMILAR_LINKS of them
 * where the chapter's id says (chapterSimilarNovels). recommendations: the answer of recommendationsPath(novel.id);
 * works: the items of authorWorksPath(novel.author.id) ([] for a novel without an author id, whose account isn't
 * asked). Both sides show the block only when both answers came (and leave it out while they load or when one failed),
 * so the same answers give the same novels in the same order.
 */
export const chapterSimilarShelf = ({ recommendations, works, novel, chapterId }) =>
  chapterSimilarNovels(similarShelf(recommendations, novel, authorShelf(works, novel), SIMILAR_SHELF_SIZE), chapterId);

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
    // Runs of spaces and tabs as one space (those that aren't one already: see plainLines).
    .replace(/[ \t]{2,}|\t/g, " ")
    .trim();

/** Plain text (from editor HTML or text) of at most max characters, cut with an ellipsis: the worker's descriptions. */
export const truncate = (text, max) => {
  const clean = htmlToText(text).replace(/\s+/g, " ");
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
};

// The API's own time format ("2026-12-11T19:54:06.1345187", sometimes with Z), read without a Date: the worker's
// sitemap formats about 2,000 of them per build on a 10 ms CPU budget. Anything else, or a day the month doesn't have,
// goes through Date, so the result is always what Date gives (fractions truncated to milliseconds, as Date does).
const API_TIME = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d{1,9}))?Z?$/;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** An API time as ISO 8601 in UTC (API times without a zone designator are UTC); undefined without a valid one. */
export const toIso = (value) => {
  if (!value) return undefined;
  const s = String(value);
  const m = API_TIME.exec(s);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const leapDay = month === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 1 : 0;
    if (year >= 1000 && month >= 1 && month <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= MONTH_DAYS[month - 1] + leapDay
      && Number(m[4]) < 24 && Number(m[5]) < 60 && Number(m[6]) < 60) {
      return `${s.slice(0, 19)}.${`${m[7] || ""}000`.slice(0, 3)}Z`;
    }
  }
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
 * A bio says something about its member when it has at least this many letters (about four words): «أكتب ما أشعر به
 * لأصل إلى قلبك» passes, «١٢ يوم وهختفي» or «كاتب .» doesn't. Emoji and decoration don't count.
 */
export const PROFILE_BIO_MIN_LETTERS = 20;

/** True for a bio worth showing as a profile's description (PROFILE_BIO_MIN_LETTERS). */
export const isDescriptiveBio = (bio) => countLetters(stripDecoration(htmlToText(bio))) >= PROFILE_BIO_MIN_LETTERS;

/**
 * A member's profile description: a bio that says something (isDescriptiveBio), else for an author «{name} على سرد:
 * {their novels}» (the titles as search results show them), else the bio as it is, else «{name} (@{user}) على سرد، …».
 * novelTitles: the titles of their public novels (an author has at least one).
 */
export const profileDescription = ({ name, userName, bio, novelTitles = [] }) =>
  (isDescriptiveBio(bio) && truncate(bio, DESCRIPTION_MAX)) ||
  (novelTitles.length
    ? truncate(`${name} على سرد: ${novelTitles.map(displayNovelTitle).join("، ")}`, DESCRIPTION_MAX)
    : truncate(bio, DESCRIPTION_MAX) || `${name} (@${userName}) على سرد، منصة القراءة والكتابة العربية.`);

/**
 * Whether a member's profile is worth a search result: one of their public novels has a published chapter, or, when
 * none has, they are an author whose bio says something (isDescriptiveBio). A member without a public novel, or whose
 * novels have no chapter yet and no bio to speak of, is noindex: the page has nothing a search could show (the novels'
 * own pages are noindex too). novels: their public novels as the API lists them (with chapterCount; the first page of
 * them); novelCount: how many there are. A novel the list doesn't show, or one without a chapter count, counts as
 * read: the page stays indexable rather than lose a real author.
 */
export const isIndexableProfile = ({ novels = [], novelCount, bio }) => {
  const shown = (novels ?? []).filter((novel) => novel && !novel.isDraft);
  const count = Math.max(Number(novelCount) || 0, shown.length);
  if (!count) return false;
  if (count > shown.length || shown.some((novel) => !Number.isFinite(novel.chapterCount) || novel.chapterCount > 0)) {
    return true;
  }
  return isDescriptiveBio(bio);
};

/** Sard's own account: its profile is the organization's (organizationJsonLd), not a person's. */
export const OFFICIAL_ACCOUNT = "sardnovels-official";
const isOfficialAccount = (userName) => String(userName ?? "").toLowerCase() === OFFICIAL_ACCOUNT;

/**
 * A member's ProfilePage (Person; for Sard's own account the Organization of the home page, by its @id). user: the
 * API's member (/api/User/{name}); name: the shown name; title: the page's title; url: the profile's canonical;
 * novelCount: their public novels.
 */
export const profilePageJsonLd = ({ user, name, title, url, novelCount }) => {
  const bio = String(user?.userBio || "").trim();
  const sameAs = [user?.facebookUrl, user?.twitterUrl].map(httpUrl).filter(Boolean);
  const counters = {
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
  };
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    name: title,
    inLanguage: "ar",
    dateCreated: toIso(user?.createdAt),
    mainEntity: isOfficialAccount(user?.userName)
      ? { ...publisherJsonLd(), ...counters }
      : {
          "@type": "Person",
          name,
          alternateName: `@${user?.userName}`,
          identifier: user?.userName,
          url,
          image: httpUrl(user?.profilePhoto) || undefined,
          description: bio || undefined,
          sameAs: sameAs.length ? sameAs : undefined,
          ...counters,
        },
  };
};

/** A novel's average rating (two decimals) once it has reviews, else null. novel: the API's. */
export const novelRating = (novel) =>
  novel?.reviewCount > 0 && novel.totalAverageScore >= 1 ? Math.round(novel.totalAverageScore * 100) / 100 : null;

/**
 * A novel page's Book. url: the novel's canonical; image: its cover (or share image), a standard cover given from the
 * site's own domain (proxiedCoverUrl: /cdn/covers/…, as the crawler pages show it); chapters: its published chapters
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
    image: proxiedCoverUrl(image),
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

/** A novel wiki's h1: «موسوعة رواية {novel}» (the novel, never the section shown). novelTitle: as stored. */
export const wikiHeading = (novelTitle) => `موسوعة رواية ${novelTitle}`;

/** A novel wiki's title: «موسوعة رواية {novel} | سرد». novelTitle: the novel's title as stored. */
export const wikiPageTitle = (novelTitle) => `${wikiHeading(novelTitle)} | ${SITE_NAME}`;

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
