// What the chapter editor keeps of pasted HTML (Word, Google Docs, a page) and pasted plain text: chapter format v1
// only (backend #74, Application/Chapters/Paragraphs/ChapterFormat.cs). The schema (chapter-extensions.jsx) drops
// everything else; these rules read the kinds a paragraph can have, make table cells paragraphs of their own, take out
// pictures that aren't Sard's, and split plain text as the format does. Plain functions over strings and DOM elements
// (paste.test.js).

import { safeImageSrc } from "../../utils/chapter-paragraphs.js";
import { COVER_BUCKET_ORIGIN } from "../../utils/cover-image.js";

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

/**
 * A picture stored by Sard for a chapter: on Sard's storage (the bucket POST /api/novel/{novelId}/chapter-images puts it
 * in, backend #86: `chapter-images/{novelId}/{id}.webp`), not merely any address whose path says chapter-images.
 */
export const isChapterPicture = (src, origin = COVER_BUCKET_ORIGIN) => {
  const safe = safeImageSrc(src);
  if (!safe) return false;
  try {
    const url = new URL(safe);
    return url.origin === origin && url.pathname.startsWith("/chapter-images/");
  } catch {
    return false;
  }
};

// Table cells end a paragraph in the format (their text is a paragraph of its own); the editor's parser would run them
// together («خليةأخرى»).
const CELLS = "td, th";

/**
 * Pasted HTML ready for the editor's parser: each table cell a paragraph of its own, and without the pictures that
 * aren't Sard's own (a page's or a document's pictures live elsewhere: Google Docs' addresses expire, Word's are files
 * on her computer, so a chapter would show them broken). A picture copied from a chapter (moved inside the editor)
 * stays. Returns { html, dropped } (how many pictures went); `parse` makes an inert document of the HTML.
 */
export const pastedHtml = (html, parse, origin = COVER_BUCKET_ORIGIN) => {
  if (!/<(?:img|td|th)[\s>]/i.test(html ?? "")) return { html, dropped: 0 };
  const body = parse(html);
  let dropped = 0;
  body.querySelectorAll("img").forEach((image) => {
    if (isChapterPicture(image.getAttribute("src"), origin)) return;
    image.remove();
    dropped += 1;
  });
  body.querySelectorAll(CELLS).forEach((cell) => {
    const paragraph = body.ownerDocument.createElement("p");
    while (cell.firstChild) paragraph.appendChild(cell.firstChild);
    cell.replaceWith(paragraph);
  });
  return { html: body.innerHTML, dropped };
};

/**
 * Plain text as the format reads it: a blank line (line breaks with only spaces between) ends a paragraph, a single
 * line break breaks the line inside one. Returns the paragraphs, each its lines; empty paragraphs are left out.
 */
export const plainTextParagraphs = (text) =>
  String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t\u00a0]*\n(?:[ \t\u00a0]*\n)*/)
    .map((block) => block.split("\n"))
    .filter((lines) => lines.some((line) => line.trim() !== ""));

/** Whether a clipboard holds words besides a picture file: HTML with text (not only that picture), or plain text. */
export const clipboardHasWords = ({ html = "", plain = "" }, parse) => {
  if (html.trim()) {
    const body = parse(html);
    body.querySelectorAll("script, style, title, meta").forEach((element) => element.remove());
    return (body.textContent ?? "").trim() !== "";
  }
  return plain.trim() !== "";
};
