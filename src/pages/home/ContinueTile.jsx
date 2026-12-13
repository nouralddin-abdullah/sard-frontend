import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import ProgressBar from "../../ui/ProgressBar";
import { formatNumber } from "../../ui/format";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import NovelCover from "../../ui/novel/NovelCover";

/**
 * A novel in «أكمل القراءة»: one link to the chapter she stopped at (as before), the cover, her progress through the
 * novel under it (the accent bar: progress is state), the title and «الفصل 3 من 12».
 */
const ContinueTile = ({ item }) => {
  const { t } = useTranslation();
  const percent = Math.round(Number(item.progressPercentage) || 0);
  const number = Number(item.lastReadChapterNumber) || 0;
  const total = Number(item.totalChapters) || 0;
  const chapter =
    number && total ? t("home.continue.chapter", { number: formatNumber(number), total: formatNumber(total) }) : null;
  return (
    <Anchor
      href={`/novel/${item.slug}/chapter/${item.lastReadChapterId}`}
      className="group block min-w-0 rounded-cover"
    >
      <NovelCover src={item.coverImageUrl} title={item.title} alt="" sizes={COVER_SIZES.shelf} className="w-full">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
        />
      </NovelCover>
      {/* Inside the link the bar is only drawn: «الفصل 3 من 12» under the title says the same in words. */}
      <span aria-hidden="true" className="mt-2 block">
        <ProgressBar value={percent} />
      </span>
      <span className="mt-2 line-clamp-2 min-h-[2lh] text-title-sm text-on-surface">{item.title}</span>
      {chapter && <span className="block truncate text-body-sm text-on-surface-variant">{chapter}</span>}
    </Anchor>
  );
};

export default ContinueTile;
