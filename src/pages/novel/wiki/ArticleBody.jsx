import { useMemo } from "react";
import { cx } from "../../../utils/cx";
import { safeArticleHtml } from "../../../utils/safe-html";

/**
 * The reading type of the entry's text (docs/design/web-design-system.md §12, "Text page"): body-lg at 1.75 on
 * on-surface, in the max-w-text column; paragraphs 16 apart, headings on the title scale, lists with their markers,
 * quotes with the start bar, links in accent-text and underlined. For the author's article HTML and the description.
 */
export const ENTRY_PROSE =
  "break-words text-body-lg leading-7 text-on-surface [&>:last-child]:mb-0 [&_p]:mb-4 [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-title-md [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-title-sm [&_h5]:mt-4 [&_h5]:mb-1 [&_h5]:font-bold [&_h6]:mt-4 [&_h6]:mb-1 [&_h6]:font-bold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:ps-5 [&_li]:mb-1 [&_li]:ps-1 [&_li>p]:mb-1 [&_blockquote]:my-4 [&_blockquote]:border-s-3 [&_blockquote]:border-outline [&_blockquote]:ps-4 [&_blockquote]:text-on-surface-variant [&_a]:text-accent-text [&_a]:underline [&_a]:decoration-accent-text/40 [&_a]:underline-offset-4 [&_a:hover]:decoration-accent-text [&_hr]:my-6 [&_hr]:border-outline-variant [&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre]:rounded-input [&_pre]:bg-surface-container [&_pre]:p-4 [&_pre]:font-sans [&_code]:font-sans [&_img]:my-4 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-input";

// Under the article's title (an h2), the author's headings step down: h1 and h2 become h3, h3 h4, and so on, so the
// page keeps its one h1 and the outline stays in order.
const STEP_DOWN = { H1: "h3", H2: "h3", H3: "h4", H4: "h5", H5: "h6", H6: "h6" };

/** The article's stored HTML, cleaned (safeArticleHtml, unchanged) and with its headings stepped down. */
const articleMarkup = (html) => {
  const holder = document.createElement("template");
  holder.innerHTML = safeArticleHtml(html);
  holder.content.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
    const replacement = document.createElement(STEP_DOWN[heading.tagName]);
    for (const { name, value } of heading.attributes) replacement.setAttribute(name, value);
    replacement.append(...heading.childNodes);
    heading.replaceWith(replacement);
  });
  return holder.innerHTML;
};

/** One article's text: the author's HTML, sanitised as before the redesign, in the entry's reading type. */
const ArticleBody = ({ html, className }) => {
  const markup = useMemo(() => articleMarkup(html), [html]);
  // data-entry-prose: the visual spec leaves its inline links out of the touch-target check (WCAG 2.5.8 exempts links
  // inside a sentence).
  return <div data-entry-prose="" className={cx(ENTRY_PROSE, className)} dangerouslySetInnerHTML={{ __html: markup }} />;
};

export default ArticleBody;
