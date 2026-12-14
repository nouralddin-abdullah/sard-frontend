import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Anchor from "../../ui/Anchor";
import { sitePath } from "../../utils/legal-pages";
import { cx } from "../../utils/cx";
import { headingId, nodeText } from "./document";
import TableBox from "./TableBox";

/**
 * The reading type of the text pages (docs/design/web-design-system.md §12, "Text page"): body-lg at a calm 1.75 line
 * height on on-surface, in the max-w-text column. Put it on the element that holds the Markdown.
 */
export const PROSE_CLASS =
  "break-words text-body-lg leading-7 text-on-surface [&_li>ol]:mt-2 [&_li>ol]:mb-0 [&_li>ul]:mt-2 [&_li>ul]:mb-0";

// Prose links look like links: accent-text, always underlined (a colour alone doesn't tell a link from the text around
// it, WCAG 1.4.1), the underline full strength on hover.
const LINK_CLASS =
  "text-accent-text underline decoration-accent-text/40 decoration-1 underline-offset-4 hover:decoration-accent-text";

/**
 * A link in a text. Addresses on this site (the other legal pages, /delete-account, "/terms" in a help article) stay in
 * the app; e-mail addresses open the mail app; other sites open in a new tab.
 */
const ProseLink = ({ href = "", children }) => {
  const path = sitePath(href) ?? (href.startsWith("/") && !href.startsWith("//") ? href : null);
  if (path) {
    return (
      <Anchor href={path} className={LINK_CLASS}>
        {children}
      </Anchor>
    );
  }
  const external = /^https?:/i.test(href);
  return (
    <a
      href={href}
      className={LINK_CLASS}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      {children}
    </a>
  );
};

// The heading scale of a long text: h1 24/27 (the page title), h2 20, h3 17, h4 15, so each level reads apart from the
// next and from a bold line of text at every width. Section headings carry their anchor (document.js headingId), for the
// table of contents and links to a section; the sticky header is kept clear by the root's scroll padding, this adds a
// little air.
const SECTION_HEADING = "mt-10 mb-3 scroll-mt-4 text-title-lg text-on-surface";

const components = (titleLevel) => ({
  h1: ({ node, children }) =>
    titleLevel === 1 ? (
      <h1 className="mb-4 text-headline-sm text-on-surface lg:text-headline-md">{children}</h1>
    ) : (
      <h2 id={headingId(nodeText(node))} className={SECTION_HEADING}>
        {children}
      </h2>
    ),
  h2: ({ node, children }) => (
    <h2 id={headingId(nodeText(node))} className={SECTION_HEADING}>
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="mt-7 mb-2 text-title-md text-on-surface">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-5 mb-2 text-title-sm text-on-surface">{children}</h4>,
  p: ({ children }) => <p className="mb-4">{children}</p>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  ul: ({ children }) => <ul className="mb-4 list-disc space-y-2 ps-5 marker:text-on-surface-variant">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="mb-4 list-decimal space-y-2 ps-5 marker:text-on-surface-variant">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="ps-1">{children}</li>,
  a: ({ href, children }) => <ProseLink href={href}>{children}</ProseLink>,
  hr: () => <hr className="my-8 border-outline-variant" />,
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-s-3 border-outline ps-4 text-on-surface-variant [&>p:last-child]:mb-0">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre
      dir="auto"
      className="mb-4 overflow-x-auto rounded-input bg-surface-container p-4 font-sans text-body-md whitespace-pre [&>code]:bg-transparent [&>code]:p-0"
    >
      {children}
    </pre>
  ),
  // The site's font, not a monospace one: those have no Arabic letters, and the fallback draws them unjoined.
  code: ({ children }) => (
    <code className="rounded-badge bg-surface-container-high px-1.5 py-0.5 font-sans text-body-md">{children}</code>
  ),
  table: ({ children }) => (
    <TableBox>
      <table className="w-full border-collapse text-body-md [&:has(th:nth-child(3))]:min-w-[36rem]">{children}</table>
    </TableBox>
  ),
  th: ({ children, style }) => (
    <th
      style={style}
      className="border border-outline-variant bg-surface-container px-3 py-2 text-start align-top font-bold text-on-surface"
    >
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border border-outline-variant px-3 py-2 align-top">
      {children}
    </td>
  ),
});

const LEGAL = components(1);
const ARTICLE = components(2);

/**
 * Markdown in the site's reading type. `titleLevel` 1 (the legal pages): the text's own «# title» is the page's h1.
 * 2 (help articles): the page draws its h1 itself, so a «#» in the text is an h2. Every h2 gets its anchor.
 */
const ProseMarkdown = ({ children, titleLevel = 1, className }) => {
  const markdown = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={titleLevel === 1 ? LEGAL : ARTICLE}>
      {children}
    </ReactMarkdown>
  );
  return className ? <div className={cx(className)}>{markdown}</div> : markdown;
};

export default ProseMarkdown;
