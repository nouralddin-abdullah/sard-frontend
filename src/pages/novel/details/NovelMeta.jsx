import { Helmet } from "react-helmet-async";
import { encodeImageUrl, novelShareImageUrl } from "../../../utils/cover-image";
import {
  displayNovelTitle,
  novelBookJsonLd,
  novelBreadcrumbJsonLd,
  novelDescription,
  novelTitle,
} from "../../../utils/seo";
import { novelCanonical } from "./novel-page";

/**
 * The novel page's head (docs/seo/spa-followups.md §5b): the title and description from the same helpers as the SEO
 * worker (novelTitle, novelDescription with `free`), so people and crawlers read the same text; og:title the displayed
 * title; the canonical and og:url the API's slug, encoded (as the worker); `noindex, follow` while the novel has no
 * published chapter (as the worker). The share image is the worker's /api/og route. The Book and the trail (genre ›
 * novel) are the worker's (src/utils/seo.js: novelBookJsonLd, novelBreadcrumbJsonLd; docs/seo/spa-followups.md §2):
 * the cover as its image, isAccessibleForFree once the chapter list is known (`chapters` is undefined until then, and
 * when it failed). Both blocks wait for the chapter list to settle (`chaptersPending`): Helmet moves a script whose
 * text changes to the end of the head, so a Book written before the list and again after it would land after the
 * trail on some loads and before it on others.
 */
const NovelMeta = ({ novel, chapters, chaptersPending = false, free, indexable }) => {
  const title = novelTitle(novel);
  const description = novelDescription(novel, { free });
  const shownTitle = displayNovelTitle(novel.title);
  const canonical = novelCanonical(novel.slug);
  const image = novelShareImageUrl(novel.slug, novel.coverImageUrl);
  const book = novelBookJsonLd({
    novel,
    url: canonical,
    image: encodeImageUrl(novel.coverImageUrl) || image,
    chapters: chapters ?? null,
  });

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

      {!chaptersPending && <script type="application/ld+json">{JSON.stringify(book)}</script>}
      {!chaptersPending && (
        <script type="application/ld+json">{JSON.stringify(novelBreadcrumbJsonLd(novel, canonical))}</script>
      )}
    </Helmet>
  );
};

export default NovelMeta;
