import { memo } from "react";
import { Helmet } from "react-helmet-async";
// The reading face's regular files, preloaded on this page (docs/design/web-design-system.md §5.2; the same ones the
// early script preloads, vite.config.js READER_FONTS): the URLs the @font-face rules ask for.
import naskhArabic400 from "@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2?url";
import naskhLatin400 from "@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-latin-400-normal.woff2?url";
import { chapterDate } from "../../../utils/chapter-date";
import { novelShareImageUrl } from "../../../utils/cover-image";
import { toUtcIso } from "../../../utils/date";
import {
  breadcrumbListJsonLd,
  chapterDescription,
  chapterJsonLd,
  chapterPageTitle,
  chapterTexts,
  isThinChapter,
  novelCoverAlt,
} from "../../../utils/seo";
import { novelCanonical } from "../details/novel-page";
import { chapterCanonical } from "./reader";

/**
 * The chapter page's head, the same as the SEO worker's (docs/seo/spa-followups.md §2 and §5c), from the same helpers in
 * src/utils/seo.js: the title «{chapter} - {novel} | سرد»; the description chapterDescription (the story's first
 * words, the author's notes before it skipped); `noindex, follow` for a chapter with almost no text (not a locked
 * one); the canonical and og:url the API's slug, encoded, and the chapter id in lower case; og:title the title; the
 * share image the worker's /api/og route; article:published_time when it came out; and the worker's Chapter and
 * BreadcrumbList JSON-LD. `listed`: the chapter's entry in the novel's list (its date and place) or null; `position`
 * its 1-based place.
 */
// The robots values of the SEO worker's chapter page, word for word (seo-worker.js: chapterPage's robots, and html()'s
// default for an indexable page), so the app's head and the crawlers' are the same.
const ROBOTS_INDEXABLE = "index, follow, max-image-preview:large";
const ROBOTS_THIN = "noindex, follow";

const ReaderMeta = memo(({ novel, chapter, listed, position, preloadFont }) => {
  const title = chapterPageTitle({ chapter, novel });
  const texts = chapterTexts(chapter.paragraphs);
  const description = chapterDescription({ novel, title: chapter.title, position, texts, locked: chapter.isLocked });
  const thin = !chapter.isLocked && isThinChapter(texts);
  const url = chapterCanonical(novel.slug, chapter.id);
  const novelUrl = novelCanonical(novel.slug);
  const image = novelShareImageUrl(novel.slug, novel.coverImageUrl);
  // When it came out (backend #39), or its entry in the list on an API without it; none for a draft its author previews.
  const published = toUtcIso(chapter.publishedAt) ?? chapterDate(listed);
  const saved = toUtcIso(chapter.updatedAt ?? listed?.updatedAt);
  const modified = saved && published && saved < published ? published : saved;

  return (
    <Helmet>
      {preloadFont && <link rel="preload" as="font" type="font/woff2" href={naskhArabic400} crossOrigin="" />}
      {preloadFont && <link rel="preload" as="font" type="font/woff2" href={naskhLatin400} crossOrigin="" />}
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="robots" content={thin ? ROBOTS_THIN : ROBOTS_INDEXABLE} />
      <link rel="canonical" href={url} />
      {published && <meta property="article:published_time" content={published} />}

      <meta property="og:type" content="article" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:image:type" content="image/jpeg" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={novelCoverAlt(novel.title)} />
      <meta property="og:url" content={url} />
      <meta property="og:locale" content="ar_AR" />
      <meta property="og:site_name" content="سرد" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      <script type="application/ld+json">
        {JSON.stringify(chapterJsonLd({ chapter, novel, url, novelUrl, position, published, modified }))}
      </script>
      <script type="application/ld+json">
        {JSON.stringify(breadcrumbListJsonLd([{ name: novel.title, url: novelUrl }, { name: chapter.title, url }]))}
      </script>
    </Helmet>
  );
});

ReaderMeta.displayName = "ReaderMeta";

export default ReaderMeta;
