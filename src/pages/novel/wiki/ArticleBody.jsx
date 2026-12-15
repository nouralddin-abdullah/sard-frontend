import { useMemo } from "react";
import { hideBrokenImages } from "../../../ui/hide-broken-images";
import { cx } from "../../../utils/cx";
import { safeArticleHtml } from "../../../utils/safe-html";

/**
 * The reading type of the entry's text (docs/design/web-design-system.md §12, "Text page"): body-lg at 1.75 on
 * on-surface, at most max-w-text (720) wide; paragraphs 16 apart, headings on the title scale, lists with their
 * markers, quotes with the start bar, links in accent-text and underlined. For the author's article HTML and the
 * description. Long words and addresses break rather than widen the page.
 */
export const ENTRY_PROSE =
  "max-w-text break-words text-body-lg leading-7 text-on-surface [&>:last-child]:mb-0 [&_p]:mb-4 [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-title-md lg:[&_h2]:text-title-lg [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-title-md [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-title-sm [&_h5]:mt-4 [&_h5]:mb-1 [&_h5]:font-bold [&_h6]:mt-4 [&_h6]:mb-1 [&_h6]:font-bold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:ps-5 [&_li]:mb-1 [&_li]:ps-1 [&_li>p]:mb-1 [&_blockquote]:my-4 [&_blockquote]:border-s-3 [&_blockquote]:border-outline [&_blockquote]:ps-4 [&_blockquote]:text-on-surface-variant [&_a]:text-accent-text [&_a]:underline [&_a]:decoration-accent-text/40 [&_a]:underline-offset-4 [&_a:hover]:decoration-accent-text [&_hr]:my-6 [&_hr]:border-outline-variant [&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre]:rounded-input [&_pre]:bg-surface-container [&_pre]:p-4 [&_pre]:font-sans [&_code]:font-sans [&_img]:my-4 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-input";

/**
 * The author's headings take the levels under the article's own: `top` is the level the author's first two (h1, h2)
 * become, and the rest follow one step down each, at most h6. Under an article title (an h2) that is h3; an article
 * without a title has no heading of its own, so its headings start at h2 and don't read as part of the article before.
 */
const levelOf = (tagName, top) => {
  const author = Number(tagName.slice(1));
  return Math.min(6, Math.max(top, top + author - 2));
};

/** The article's stored HTML, cleaned (safeArticleHtml) and with its headings set under the article's level. */
const articleMarkup = (html, top) => {
  const holder = document.createElement("template");
  holder.innerHTML = safeArticleHtml(html);
  holder.content.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
    const replacement = document.createElement(`h${levelOf(heading.tagName, top)}`);
    for (const { name, value } of heading.attributes) replacement.setAttribute(name, value);
    replacement.append(...heading.childNodes);
    heading.replaceWith(replacement);
  });
  return holder.innerHTML;
};

/**
 * One article's text: the author's HTML, sanitised (safeArticleHtml), in the entry's reading type. `titled`: the
 * article has its own title (an h2) above it.
 */
const ArticleBody = ({ html, titled = true, className }) => {
  const markup = useMemo(() => articleMarkup(html, titled ? 3 : 2), [html, titled]);
  // data-entry-prose: the visual spec leaves its inline links out of the touch-target check (WCAG 2.5.8 exempts links
  // inside a sentence). A picture in the HTML whose address is dead is hidden (hideBrokenImages).
  return (
    <div
      ref={hideBrokenImages}
      data-entry-prose=""
      className={cx(ENTRY_PROSE, className)}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
};

export default ArticleBody;
