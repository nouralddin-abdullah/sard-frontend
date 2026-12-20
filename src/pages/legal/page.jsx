import "../../locale/info";
import { cx } from "../../utils/cx";
import { useMemo } from "react";
import PageMeta from "../../components/common/PageMeta";
import Container from "../../ui/Container";
import { LEGAL_PAGES, legalDisplayText } from "../../utils/legal-pages";
import { pageBreadcrumbJsonLd } from "../../utils/seo";
import ProseMarkdown, { PROSE_CLASS } from "../info/ProseMarkdown";
import TableOfContents from "../info/TableOfContents";
import { documentSections } from "../info/document";
import { useHashScroll } from "../info/useHashScroll";
import privacyPolicy from "../../content/legal/privacy-policy.ar.md?raw";
import termsOfService from "../../content/legal/terms-of-service.ar.md?raw";
import communityGuidelines from "../../content/legal/community-guidelines.ar.md?raw";

// The owner's texts, as published (see utils/legal-pages). The SEO worker serves the same files to crawlers.
const TEXTS = { privacy: privacyPolicy, terms: termsOfService, guidelines: communityGuidelines };

/**
 * A legal page (/privacy, /terms, /guidelines; docs/design/page-inventory.md Phase 6A): the owner's text, unchanged, in
 * the text template (docs/design/web-design-system.md §12): the reading column (max-w-text) in the site's reading type,
 * its own «# title» the page's one h1. Its `##` sections make a table of contents: from lg a sticky start column that
 * marks the section being read, below lg a closed «المحتويات» card under the introduction. Every section has an anchor
 * (/privacy#9-حذف-حسابك), and a link to one scrolls to it once the text is drawn.
 */
const LegalPage = ({ pageKey }) => {
  const page = LEGAL_PAGES.find((item) => item.key === pageKey);
  const { head, body, sections } = useMemo(() => documentSections(legalDisplayText(TEXTS[page.key])), [page.key]);
  useHashScroll();

  return (
    <>
      <PageMeta
        title={page.title}
        description={page.description}
        path={page.path}
        jsonLd={pageBreadcrumbJsonLd(page.name, page.path)}
      />
      <Container className="pt-6 lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,45rem)] lg:justify-center lg:gap-12 lg:pt-10 xl:gap-16">
        <aside className="hidden lg:block">
          <TableOfContents sections={sections} />
        </aside>
        <article className={cx(PROSE_CLASS, "mx-auto w-full max-w-text lg:mx-0")}>
          <ProseMarkdown>{head}</ProseMarkdown>
          <TableOfContents sections={sections} variant="disclosure" className="lg:hidden" />
          <ProseMarkdown>{body}</ProseMarkdown>
        </article>
      </Container>
    </>
  );
};

export default LegalPage;
