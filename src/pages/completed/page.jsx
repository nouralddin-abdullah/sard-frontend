import { useId } from "react";
import PageMeta from "../../components/common/PageMeta";
import { INTRO, META, NAME, PATH, completedJsonLd, completedSections } from "../../content/completed-page";
import { useCompletedNovels } from "../../hooks/novel/useCompletedNovels";
import Container from "../../ui/Container";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import SectionHeader from "../../ui/SectionHeader";
import CoverGrid from "../../ui/novel/CoverGrid";
import NovelTile from "../../ui/novel/NovelTile";
import ShelfSkeleton from "../../ui/novel/ShelfSkeleton";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { SITE_NAME } from "../../utils/seo";
import { novelPath } from "../novel/details/novel-page";

/** One genre's complete novels under their heading. first: the page's first section, whose covers load at once. */
const CompletedSection = ({ heading, novels, first }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={heading} />
      <CoverGrid label={heading}>
        {novels.map((novel, index) => (
          <NovelTile
            key={novel.id}
            href={novelPath(novel.slug)}
            title={novel.title}
            coverUrl={novel.coverImageUrl}
            meta={novel.author?.displayName}
            sizes={COVER_SIZES.grid}
            loading={first && index < 4 ? "eager" : "lazy"}
            reserveTitle
          />
        ))}
      </CoverGrid>
    </section>
  );
};

/**
 * «روايات مكتملة» (/completed): every complete novel, a section per genre, for people who want a whole story now. The
 * texts, the list and the structured data are src/content/completed-page.js, which the SEO worker renders for crawlers.
 */
const CompletedPage = () => {
  const query = useCompletedNovels();
  const sections = completedSections(query.data);

  return (
    <>
      <PageMeta
        title={META.title}
        description={META.description}
        path={PATH}
        robots="index, follow"
        jsonLd={query.data && completedJsonLd(sections)}
      />
      <Container className="flex flex-col gap-7 pt-6 lg:gap-10 lg:pt-8">
        <PageHeader breadcrumbs={[{ label: SITE_NAME, href: "/" }, { label: NAME }]} title={NAME} description={INTRO} />
        {query.isPending && <ShelfSkeleton />}
        {query.error && (
          <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
        )}
        {sections.map((section, index) => (
          <CompletedSection key={section.slug} heading={section.heading} novels={section.novels} first={index === 0} />
        ))}
      </Container>
    </>
  );
};

export default CompletedPage;
