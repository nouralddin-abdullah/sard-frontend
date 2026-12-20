import { SITE_URL, isCompleteNovel } from "../../../utils/seo.js";
import { translateGenre } from "../../../utils/translate-genre.js";

// The novel page's decisions that don't need React (docs/design/page-inventory.md Phase 1B), kept here so they are
// unit-tested (novel-page.test.js): what «ابدأ القراءة» opens, where the reader stopped, the chapter list's states,
// the two shelves of other novels, the old-slug rule and the page's canonical. The SEO worker
// (cloudflare-worker/seo-worker.js) follows the same rules for crawlers.

/** A novel slug starts with the first five hex characters of the novel's id and a dash: `<5 hex>-<title>`. */
const SLUG_PREFIX = /^[0-9a-f]{5}-/i;

/** The page's canonical: the API's slug, encoded, as the SEO worker writes it (never the URL as it was typed). */
export const novelCanonical = (slug) => `${SITE_URL}/novel/${encodeURIComponent(slug)}`;

/** A novel's own address in the app, for links. */
export const novelPath = (slug) => `/novel/${encodeURIComponent(slug)}`;

/** A chapter's address in the app (the chapter id as the API gives it). */
export const chapterPath = (slug, chapterId) => `${novelPath(slug)}/chapter/${chapterId}`;

/** A genre page's address. */
export const genrePath = (slug) => `/genre/${encodeURIComponent(slug)}`;

/**
 * The current slug of a renamed novel (docs/seo/spa-followups.md §5a), from the list of every public novel
 * (GET /api/novel: id, slug, title): the one novel whose slug starts with the same five hex characters and a dash
 * (case-insensitive) as the slug the API didn't know. Null when the slug has no such prefix, when none or several
 * novels match, or when the match is the slug that was asked for (no loop when the API can't find its own slug). The
 * worker's novelForOldSlug follows the same rule.
 */
export const findRenamedSlug = (novels, requested) => {
  const asked = String(requested ?? "").trim();
  if (!SLUG_PREFIX.test(asked)) return null;
  const prefix = asked.slice(0, 6).toLowerCase();
  const matches = (Array.isArray(novels) ? novels : []).filter(
    (novel) => typeof novel?.slug === "string" && novel.slug.slice(0, 6).toLowerCase() === prefix
  );
  if (matches.length !== 1) return null;
  const [match] = matches;
  return match.slug === asked ? null : match.slug;
};

/** Whether a slug could be an old slug of a renamed novel (it has the id prefix), so a 404 is worth a look-up. */
export const mayBeRenamed = (slug) => SLUG_PREFIX.test(String(slug ?? "").trim());

/**
 * Where a renamed novel's old address leads: its current page, the same chapter (lower-case id, as the worker) on the
 * chapter route, the same sub-page (`subpage`: "supporters") on its route, and the query kept.
 */
export const renamedTarget = (slug, { chapterId, subpage, search = "" } = {}) =>
  `${novelPath(slug)}${chapterId ? `/chapter/${String(chapterId).toLowerCase()}` : subpage ? `/${subpage}` : ""}${search}`;

/**
 * What the main button opens: the chapter she stopped at (`continuing`) when her progress names one still in the
 * list, else the first chapter in the author's order. Null without chapters.
 *   progress: GET /api/library/novel/{id}/progress ({ hasProgress, progress: { lastReadChapterId, … } }).
 */
export const readTarget = (chapters, progress) => {
  const list = Array.isArray(chapters) ? chapters : [];
  if (list.length === 0) return null;
  const lastId = progress?.hasProgress ? progress.progress?.lastReadChapterId : null;
  const last = lastId ? list.find((chapter) => sameId(chapter.id, lastId)) : null;
  return last ? { chapter: last, continuing: true } : { chapter: list[0], continuing: false };
};

const sameId = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/**
 * The chapter list's rows in the author's order (newest-first reverses it), each with its state for this reader:
 * `current` (where she stopped), `read` (before it), `locked` (early access she hasn't unlocked: a subscriber reads
 * them like the others) and its position. The list never numbers chapters itself: a chapter is its title.
 */
export const chapterRows = (chapters, { progress, subscribed = false, newestFirst = false } = {}) => {
  const list = Array.isArray(chapters) ? chapters : [];
  const lastId = progress?.hasProgress ? progress.progress?.lastReadChapterId : null;
  const currentIndex = lastId ? list.findIndex((chapter) => sameId(chapter.id, lastId)) : -1;
  const rows = list.map((chapter, index) => ({
    chapter,
    position: index + 1,
    current: index === currentIndex,
    read: currentIndex > -1 && index < currentIndex,
    locked: Boolean(chapter.isLocked) && !subscribed,
  }));
  return newestFirst ? rows.reverse() : rows;
};

/** Free to read: there are chapters and none is locked (the worker's `free` for the description and the answer). */
export const isFreeNovel = (chapters) =>
  Array.isArray(chapters) && chapters.length > 0 && chapters.every((chapter) => !chapter.isLocked);

/**
 * Whether the novel has a published chapter to read: the chapter list once loaded, else the novel's own count. A novel
 * without one is `noindex, follow`, as the worker serves it.
 */
export const hasChapters = (novel, chapters, chaptersLoaded) =>
  chaptersLoaded ? Array.isArray(chapters) && chapters.length > 0 : Number(novel?.chapterCount) > 0;

/** «مكتملة», «متوقفة» or «مستمرة»: complete when the status or the author's title says so (the worker's status line). */
export const novelStatus = (novel) => {
  if (isCompleteNovel(novel)) return "complete";
  return String(novel?.status ?? "").toLowerCase() === "hiatus" ? "hiatus" : "ongoing";
};

/** The trail above the h1, as the worker's BreadcrumbList: سرد › روايات {first genre} › {title}. */
export const novelBreadcrumbs = (novel, { home = "سرد", genreLabel = (name) => `روايات ${name}` } = {}) => {
  const genre = (novel?.genresList ?? []).find((g) => g?.slug);
  return [
    { label: home, href: "/" },
    ...(genre ? [{ label: genreLabel(translateGenre(genre.name)), href: genrePath(genre.slug) }] : []),
    { label: novel?.title ?? "" },
  ];
};

/** How many novels each shelf shows, as the worker links them. */
export const AUTHOR_SHELF_SIZE = 12;
export const SIMILAR_SHELF_SIZE = 6;
/** Recommendations asked for (GET /api/novel/{id}/recommendations?count=): room for the six once the author's own and
 * those without chapters are left out. The novel page and the reader's «روايات مشابهة» share the request. */
export const RECOMMENDATIONS = 12;

const readable = (novel) =>
  Boolean(novel?.slug) && String(novel?.title ?? "").trim() !== "" && Number(novel?.chapterCount) > 0 && !novel?.isDraft;

/**
 * «روايات أخرى نشرها …»: the account's other novels with a chapter to read, in the API's order (newest first), up to
 * 12. works: GET /api/myworks/user/{authorId} items.
 */
export const authorShelf = (works, novel, max = AUTHOR_SHELF_SIZE) =>
  (Array.isArray(works) ? works : []).filter((work) => readable(work) && !sameId(work.id, novel?.id)).slice(0, max);

/**
 * «روايات مشابهة»: recommended novels with a chapter to read, never the novel itself nor one already on the author's
 * shelf, up to 6. recommendations: GET /api/novel/{id}/recommendations.
 */
export const similarShelf = (recommendations, novel, authorNovels = [], max = SIMILAR_SHELF_SIZE) => {
  const taken = new Set([novel?.id, ...authorNovels.map((work) => work.id)].map((id) => String(id ?? "").toLowerCase()));
  return (Array.isArray(recommendations) ? recommendations : [])
    .filter((item) => readable(item) && !taken.has(String(item.id ?? "").toLowerCase()))
    .slice(0, max);
};

/**
 * The parts of the download answer around its link (novelDownloadFaq's appLinkText): [before, link text, after], or
 * the whole answer and no link when the words aren't in it.
 */
export const splitAnswer = ({ answer, appLinkText }) => {
  const at = appLinkText ? answer.indexOf(appLinkText) : -1;
  if (at < 0) return [answer, null, ""];
  return [answer.slice(0, at), appLinkText, answer.slice(at + appLinkText.length)];
};
