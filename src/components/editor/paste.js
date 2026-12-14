// What the chapter editor keeps of pasted HTML (Word, Google Docs, a page): chapter format v1 only (backend #74). The
// schema (chapter-extensions.jsx) drops everything else; these rules read the kinds a paragraph can have and take out
// pictures that aren't Sard's. Plain functions over DOM elements.

import { safeImageSrc } from "../../utils/chapter-paragraphs";

/** The paragraph kinds that are written as data-kind (text has none). */
export const BLOCK_KINDS = ["center", "quote"];

/**
 * A paragraph's kind read from HTML: `data-kind` (what the editor writes and loads). A paragraph pasted from a document
 * or a page (Word, Google Docs, a site) has none: a centered one stays centered, one inside a <blockquote> becomes a
 * quote, any other is text. Only the kinds the format has: nothing else of the pasted styles is kept.
 */
export const pastedKind = (element) => {
  const kind = (element.getAttribute("data-kind") || "").toLowerCase();
  if (element.hasAttribute("data-kind")) return BLOCK_KINDS.includes(kind) ? kind : "text";
  const align = (element.style?.textAlign || element.getAttribute("align") || "").toLowerCase();
  if (align === "center") return "center";
  if (element.closest?.("blockquote")) return "quote";
  return "text";
};

/** A picture uploaded to Sard for a chapter (POST /api/novel/{novelId}/chapter-images, backend #86). */
export const isChapterPicture = (src) => {
  const safe = safeImageSrc(src);
  if (!safe) return false;
  try {
    return new URL(safe).pathname.includes("/chapter-images/");
  } catch {
    return false;
  }
};

/**
 * Pasted HTML without the pictures that aren't Sard's own: a page's or a document's pictures live elsewhere (Google
 * Docs' addresses expire, Word's are files on her computer), so a chapter would show them broken. A picture copied from
 * a chapter (moved inside the editor) stays. Returns { html, dropped } (how many pictures went); `parse` makes an inert
 * document of the HTML.
 */
export const pastedHtml = (html, parse) => {
  if (!/<img[\s>]/i.test(html ?? "")) return { html, dropped: 0 };
  const body = parse(html);
  let dropped = 0;
  body.querySelectorAll("img").forEach((image) => {
    if (isChapterPicture(image.getAttribute("src"))) return;
    image.remove();
    dropped += 1;
  });
  return { html: body.innerHTML, dropped };
};
