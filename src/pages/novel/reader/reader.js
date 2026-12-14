import { SITE_URL } from "../../../utils/seo.js";
import { paragraphKind } from "../../../utils/chapter-paragraphs.js";

// The chapter reader's decisions that don't need React (docs/design/page-inventory.md Phase 1C), unit-tested in
// reader.test.js: where the chapter sits in the novel's list (previous, next, its position), the reader's own
// addresses, which part of the page a ?p= / ?comments link opens, and when a tap on the page means "show or hide the
// bars". The SEO worker (cloudflare-worker/seo-worker.js) uses the same position and canonical rules for crawlers.

/** Chapter ids are GUIDs; the API lists them in lower case, a typed address may not be. */
export const sameId = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a chapter id could exist at all (the worker answers 404 for anything else). */
export const isChapterId = (value) => GUID.test(String(value ?? ""));

/**
 * The chapter's place in the novel's list (the author's order): its index (-1 when the list doesn't have it, as for a
 * draft its author previews), its 1-based position (null then), and the chapters before and after it (null at the ends
 * or when it isn't listed).
 */
export const chapterNeighbours = (chapters, chapterId) => {
  const list = Array.isArray(chapters) ? chapters : [];
  const index = list.findIndex((chapter) => sameId(chapter?.id, chapterId));
  return {
    index,
    position: index >= 0 ? index + 1 : null,
    previous: index > 0 ? list[index - 1] : null,
    next: index >= 0 && index < list.length - 1 ? list[index + 1] : null,
  };
};

/** A novel's page in the app. */
export const novelHref = (slug) => `/novel/${encodeURIComponent(slug)}`;

/** A chapter in the reader (the id lower case, as the API and the worker write it). */
export const chapterHref = (slug, chapterId) => `${novelHref(slug)}/chapter/${String(chapterId).toLowerCase()}`;

/**
 * The chapter page's canonical, as the SEO worker writes it: the API's slug, encoded, and the chapter id in lower case
 * (never the address as it was typed).
 */
export const chapterCanonical = (slug, chapterId) => `${SITE_URL}${chapterHref(slug, chapterId)}`;

/** The chapter's paragraphs in the author's order. */
export const orderedParagraphs = (paragraphs) =>
  (Array.isArray(paragraphs) ? paragraphs : []).slice().sort((a, b) => (a?.orderIndex ?? 0) - (b?.orderIndex ?? 0));

/** The paragraphs a reader sees: an image with no address the site can load shows nothing and is left out. */
export const hasParagraphs = (chapter) => Array.isArray(chapter?.paragraphs) && chapter.paragraphs.length > 0;

/**
 * A locked chapter for this reader (early access, #94): the API sends no text, and a lock message. A locked chapter the
 * reader can read (the author, a subscriber) has its paragraphs.
 */
export const isLockedForReader = (chapter) => Boolean(chapter?.isLocked) && !hasParagraphs(chapter);

/**
 * The chapter's own comments (the API's commentsCount: top-level comments on the chapter, not its paragraphs'), what
 * its comments button and the end card count, as the thread they open lists, the old reader and the app
 * (reader_screen.dart). totalCommentsCount adds the paragraphs' comments, which their markers show.
 */
export const chapterComments = (chapter) => Number(chapter?.commentsCount) || 0;

/**
 * What a reader link opens over the chapter, the app's addresses (sard-app routes.dart): `?p=<paragraph id>` a
 * paragraph's comments, scrolled to it (a notification's thread); `?comments=1` the chapter's comments. Null otherwise.
 */
export const openedFromLink = (search, paragraphs) => {
  const params = new URLSearchParams(search ?? "");
  const paragraphId = params.get("p");
  if (paragraphId) {
    const paragraph = (Array.isArray(paragraphs) ? paragraphs : []).find((item) => sameId(item?.id, paragraphId));
    if (paragraph && paragraphKind(paragraph) !== "break") return { type: "paragraph", paragraph };
  }
  if (params.has("comments")) return { type: "chapter" };
  return null;
};

// What a tap on the page leaves alone: controls and links keep their own taps, and so do the chapter's pictures.
const INTERACTIVE = "a, button, input, textarea, select, label, summary, [role='button'], [role='link'], [contenteditable='true'], dialog";

/**
 * Whether a click on the page is a tap that shows or hides the bars (the app's tap-to-toggle): a primary click on the
 * text, not on a control, and not the end of a text selection.
 */
export const isPageTap = (event, selection) => {
  if (!event || event.defaultPrevented) return false;
  if (event.button !== undefined && event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const target = event.target;
  if (target && typeof target.closest === "function" && target.closest(INTERACTIVE)) return false;
  if (selection && !selection.isCollapsed && String(selection).trim() !== "") return false;
  return true;
};

/**
 * Whether a key press may turn the page (the arrows to the previous or next chapter): not while typing, not inside a
 * control that uses the arrows itself (a segmented control, a menu, a slider, a field), not inside an open sheet or
 * popover, and not with a modifier (Alt+Arrow is the browser's back and forward).
 */
export const mayTurnPage = (event) => {
  if (!event || event.defaultPrevented) return false;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const target = event.target;
  if (!target || typeof target.closest !== "function") return true;
  return !target.closest(
    "input, textarea, select, [contenteditable='true'], [role='radiogroup'], [role='radio'], [role='slider'], [role='menu'], [role='menuitem'], [role='listbox'], [role='tablist'], dialog, [popover]"
  );
};

/** In RTL the left arrow goes forward (the next chapter is at the inline end, on the left), the right arrow back. */
export const pageTurn = (key, direction = "rtl") => {
  const forward = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
  const back = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
  if (key === forward) return "next";
  if (key === back) return "previous";
  return null;
};

/** How far through the chapter the page is scrolled, 0–100. A chapter that fits the screen is read once it shows. */
export const scrollProgress = (scrollY, scrollHeight, viewportHeight) => {
  const room = scrollHeight - viewportHeight;
  if (!(room > 0)) return 100;
  return Math.min(100, Math.max(0, (scrollY / room) * 100));
};
