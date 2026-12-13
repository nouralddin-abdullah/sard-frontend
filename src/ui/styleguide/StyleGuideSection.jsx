import SectionHeader from "../SectionHeader";

/** One section of the /__ui style guide: an h2 and its specimens. */
const StyleGuideSection = ({ id, title, children }) => (
  <section aria-labelledby={id} data-section={id} className="flex flex-col gap-6">
    <SectionHeader id={id} title={title} className="mb-0" />
    {children}
  </section>
);

export default StyleGuideSection;
