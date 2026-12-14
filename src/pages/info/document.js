// Helpers for the text pages (the legal pages, help articles): the anchor of a section heading, a document's sections
// for its table of contents, and a help article's body without its title. Plain functions, unit-tested
// (document.test.js); the pages render the Markdown with ProseMarkdown.

/**
 * A heading's anchor: its letters and digits without tashkeel, every other run of characters a dash («2.1 بيانات
 * الحساب» -> «2-1-بيانات-الحساب», «سلّم العقوبات» -> «سلم-العقوبات»).
 */
export const headingId = (text) =>
  String(text ?? "")
    .normalize("NFC")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{Nd}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

/** Inline Markdown as plain text: link texts without their targets, no emphasis or code marks. */
export const inlineText = (markdown) =>
  String(markdown ?? "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|_|`|~~)/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The text of a rendered heading (react-markdown's hast node): every text node under it, joined. */
export const nodeText = (node) => {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return (node.children ?? []).map(nodeText).join("");
};

const SECTION = /^##\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(```|~~~)/;

/**
 * A document split for its table of contents: `head` (the Markdown before the first `##` section: the title, the date,
 * the introduction), `body` (from that section on) and `sections` ([{ id, title }], one per `##` heading, in order).
 * Headings inside fenced code are not sections. Joined again, head and body are the document.
 */
export const documentSections = (markdown) => {
  const lines = String(markdown ?? "").split("\n");
  const sections = [];
  let first = -1;
  let fenced = false;
  lines.forEach((line, index) => {
    if (FENCE.test(line)) fenced = !fenced;
    if (fenced) return;
    const match = SECTION.exec(line);
    if (!match) return;
    if (first < 0) first = index;
    const title = inlineText(match[1]);
    sections.push({ id: headingId(title), title });
  });
  if (first < 0) return { head: lines.join("\n"), body: "", sections };
  return { head: lines.slice(0, first).join("\n"), body: lines.slice(first).join("\n"), sections };
};

/**
 * A help article's Markdown without its own title: each file starts with «# <title>», which the page already shows as
 * its one h1. A first heading that is not the title stays (the page then renders it as an h2).
 */
export const articleBody = (markdown, title) => {
  const text = String(markdown ?? "").replace(/^\uFEFF/, "");
  const match = /^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/.exec(text);
  if (!match || inlineText(match[1]) !== String(title ?? "").trim()) return text;
  return text.slice(match[0].length).replace(/^\s*\n/, "");
};
