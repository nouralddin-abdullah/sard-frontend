import Container from "../../ui/Container";
import { cx } from "../../utils/cx";

/**
 * A section of a writer page: its h2 (title-lg, headline-sm from lg: a step under the marketing h1) with an optional
 * lead under it, then the content, in the page column (or a narrower `width`). `id` is the section's anchor; it keeps
 * clear of the sticky header when a link jumps to it.
 */
const WriterSection = ({ id, title, lead, width = "page", className, children }) => (
  <section id={id} aria-labelledby={`${id}-title`} className={cx("scroll-mt-20 lg:scroll-mt-24", className)}>
    <Container width={width}>
      <div className="mb-5 flex flex-col gap-2 lg:mb-6">
        <h2 id={`${id}-title`} className="text-title-lg text-on-surface lg:text-headline-sm">
          {title}
        </h2>
        {lead && <p className="max-w-text text-body-lg text-on-surface-variant">{lead}</p>}
      </div>
      {children}
    </Container>
  </section>
);

export default WriterSection;
