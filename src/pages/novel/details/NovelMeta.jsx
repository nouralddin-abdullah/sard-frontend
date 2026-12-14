import { Helmet } from "react-helmet-async";
import { encodeImageUrl, novelShareImageUrl } from "../../../utils/cover-image";
import { displayNovelTitle, novelDescription, novelTitle } from "../../../utils/seo";
import { translateGenre } from "../../../utils/translate-genre";
import { novelCanonical } from "./novel-page";

/**
 * The novel page's head (docs/seo/spa-followups.md §5b): the title and description from the same helpers as the SEO
 * worker (novelTitle, novelDescription with `free`), so people and crawlers read the same text; og:title the displayed
 * title; the canonical and og:url the API's slug, encoded (as the worker); `noindex, follow` while the novel has no
 * published chapter (as the worker). The share image is the worker's /api/og route. The Book JSON-LD is unchanged but
 * for its url, which is the canonical.
 */
const NovelMeta = ({ novel, chapters, free, indexable }) => {
  const title = novelTitle(novel);
  const description = novelDescription(novel, { free });
  const shownTitle = displayNovelTitle(novel.title);
  const canonical = novelCanonical(novel.slug);
  const image = novelShareImageUrl(novel.slug, novel.coverImageUrl);
  const genres = (novel.genresList ?? []).map((genre) => translateGenre(genre.name));

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      {!indexable && <meta name="robots" content="noindex, follow" />}

      <meta property="og:type" content="book" />
      <meta property="og:title" content={shownTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:image:type" content="image/jpeg" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={`غلاف رواية ${novel.title}`} />
      <meta property="og:url" content={canonical} />
      <meta property="og:locale" content="ar_AR" />
      <meta property="og:site_name" content="سرد" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={shownTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      <link rel="canonical" href={canonical} />

      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Book",
          name: novel.title,
          description: novel.summary,
          image: encodeImageUrl(novel.coverImageUrl) || undefined,
          author: {
            "@type": "Person",
            name: novel.author?.displayName,
            url: `https://www.sardnovels.com/profile/${novel.author?.userName}`,
          },
          aggregateRating: novel.overallRating
            ? {
                "@type": "AggregateRating",
                ratingValue: novel.overallRating,
                reviewCount: novel.reviewCount || 0,
                bestRating: 5,
                worstRating: 1,
              }
            : undefined,
          genre: genres.join(", "),
          inLanguage: "ar",
          datePublished: novel.createdAt,
          numberOfPages: chapters?.length || 0,
          url: canonical,
        })}
      </script>
    </Helmet>
  );
};

export default NovelMeta;
