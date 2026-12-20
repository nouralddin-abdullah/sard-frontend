import DOMPurify from "dompurify";

// Stored text that the site shows as HTML (chapter paragraphs, wiki articles) is written by members, so it is cleaned
// in the browser before it is rendered or parsed, whatever the server stored.

// A chapter paragraph shows the editor's inline formatting and pictures only, as the API's chapter format keeps them
// (backend #74). Any other tag is dropped and its text kept; the only attributes left are a picture's src and alt.
const PARAGRAPH = {
  ALLOWED_TAGS: ["strong", "b", "em", "i", "u", "s", "br", "img"],
  ALLOWED_ATTR: ["src", "alt"],
  ALLOWED_URI_REGEXP: /^https?:\/\//i,
};

/** A chapter paragraph's stored HTML, safe to render. */
export const safeParagraphHtml = (html) => {
  const fragment = DOMPurify.sanitize(html ?? "", { ...PARAGRAPH, RETURN_DOM_FRAGMENT: true });
  // A picture whose source wasn't a web address has nothing left to show.
  fragment.querySelectorAll("img:not([src])").forEach((img) => img.remove());
  const holder = document.createElement("template");
  holder.content.appendChild(fragment);
  return holder.innerHTML;
};

// A text, center or quote paragraph in chapter format v1 (backend #74) holds inline formatting only: its pictures are
// image paragraphs of their own, so none is shown inside one.
const INLINE = {
  ALLOWED_TAGS: ["strong", "b", "em", "i", "u", "s", "br"],
  ALLOWED_ATTR: [],
};

/** A format v1 paragraph's inline HTML (text, center, quote), safe to render. */
export const safeInlineHtml = (html) => DOMPurify.sanitize(html ?? "", INLINE);

// A wiki article keeps the editor's formatting (AddArticleModal: Tiptap's StarterKit, underline, and a "font" that the
// editor writes as a class on a <span>: noto-sans-arabic-regular «عادي» or -extrabold «ثقيل»; the other weights of
// that family are the old classes, still mapped in index.css). Author `style` and `id` never stay: a style could lay a
// fixed layer over the whole page (or a link over it), an id could clash with the page's own. Any other class goes
// too, so an author can't borrow the site's utilities either (a pasted span keeps whatever class it had).
const ARTICLE_CLASS = /^noto-sans-arabic-(?:regular|medium|semibold|bold|extrabold)$/;

/** The classes of an article element that stay: the editor's font classes, in order, without repeats; null for none. */
export const articleClasses = (value) => {
  const kept = [...new Set(String(value ?? "").split(/\s+/).filter((name) => ARTICLE_CLASS.test(name)))];
  return kept.length ? kept.join(" ") : null;
};

const ARTICLE = { USE_PROFILES: { html: true }, FORBID_ATTR: ["style", "id"] };

const keepArticleClasses = (_node, data) => {
  if (data.attrName !== "class") return;
  const kept = articleClasses(data.attrValue);
  if (kept) data.attrValue = kept;
  else data.keepAttr = false;
};

/**
 * A wiki article's stored HTML, safe to render: its formatting stays (with the editor's font classes), while scripts,
 * event handlers, unsafe links, author styles and ids, and any other class go.
 */
export const safeArticleHtml = (html) => {
  DOMPurify.addHook("uponSanitizeAttribute", keepArticleClasses);
  try {
    return DOMPurify.sanitize(html ?? "", ARTICLE);
  } finally {
    DOMPurify.removeHook("uponSanitizeAttribute", keepArticleClasses);
  }
};

/**
 * Stored HTML as an inert document: nothing in it runs or loads (unlike an element's innerHTML, where a picture still
 * loads and fires its handlers), so its text and elements can be read safely.
 */
export const parseHtml = (html) => new DOMParser().parseFromString(html ?? "", "text/html").body;

/**
 * The plain text of stored HTML, as a reader would see it, read without running or loading anything in it: the text
 * of elements that show none (a script, a style) is left out.
 */
export const htmlToText = (html) => {
  const body = parseHtml(html);
  body.querySelectorAll("script, style, noscript, template, iframe, object, embed, svg, math").forEach((el) => el.remove());
  return body.textContent ?? "";
};
