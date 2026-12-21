import "../../../locale/novel";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useAuthorNovels } from "../../../hooks/novel/useAuthorNovels";
import { useGetNovelRecommendations } from "../../../hooks/novel/useGetNovelRecommendations";
import SectionHeader from "../../../ui/SectionHeader";
import { formatNumber } from "../../../ui/format";
import NovelTile from "../../../ui/novel/NovelTile";
import { RECOMMENDATIONS, chapterSimilarShelf, displayNovelTitle } from "../../../utils/seo";
import { novelPath } from "../details/novel-page";

// Three tiles across the reader's column: 30% of a phone's width, about 200 px from the column's full width.
const SIZES = "(min-width:720px) 200px, 30vw";

/**
 * «روايات مشابهة» at the end of a chapter: three of the novel page's own «روايات مشابهة», picked by the chapter, with the
 * rule and the two requests the SEO worker's chapter page uses (chapterSimilarShelf in src/utils/seo.js: the
 * recommendations, less the account's novels), so crawlers and readers see the same three. Loaded only when the reader
 * nears the end of the chapter (ReaderView), so it never delays the text. Nothing while it loads, when either request
 * failed (as the worker, which leaves it out then) or when it is empty: the chapter ends with its card as before.
 */
const ReaderSimilarNovels = ({ novel, chapterId }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const works = useAuthorNovels(novel.author?.id);
  const recommendations = useGetNovelRecommendations(novel.id, RECOMMENDATIONS, true);
  // Both answers or nothing: the account's novels are left out of the similar ones (a novel without an author id asks
  // for none, as the worker).
  if ((novel.author?.id && !works.isSuccess) || !recommendations.isSuccess) return null;
  const picked = chapterSimilarShelf({ recommendations: recommendations.data, works: works.data ?? [], novel, chapterId });
  if (picked.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <SectionHeader id={headingId} title={t("reader.similar")} />
      <ul className="grid grid-cols-3 gap-3 md:gap-4">
        {picked.map((item) => {
          const chapters = Number(item.chapterCount) || 0;
          return (
            <li key={item.id} className="min-w-0">
              <NovelTile
                href={novelPath(item.slug)}
                title={displayNovelTitle(item.title)}
                coverUrl={item.coverImageUrl}
                meta={t("novel.chapters.count", { count: chapters, formatted: formatNumber(chapters) })}
                sizes={SIZES}
                reserveTitle
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default ReaderSimilarNovels;
