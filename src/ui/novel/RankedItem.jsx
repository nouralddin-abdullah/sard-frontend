import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import { formatNumber } from "../format";
import { COVER_SIZES } from "./cover-sizes";
import NovelCover from "./NovelCover";

/**
 * A novel with its rank (docs/design/web-design-system.md §11.8): the numeral in a 32-wide column (ranks 1–3 title-lg
 * 800 on-surface, then title-md 700 on-surface-variant: weight, never medals or colours), a 48 cover, the title (two
 * lines), the author and the stats. One <a href>.
 */
const RankedItem = ({ rank, href, title, coverUrl, author, stats, className }) => {
  const { t } = useTranslation();
  const top = rank <= 3;
  return (
    <Anchor href={href} className={cx("relative flex items-center gap-3 rounded-input py-2 state-layer", className)}>
      <span
        aria-hidden="true"
        className={cx(
          "w-8 shrink-0 text-center tabular-nums",
          top ? "text-title-lg font-extrabold text-on-surface" : "text-title-md font-bold text-on-surface-variant"
        )}
      >
        {formatNumber(rank)}
      </span>
      <span className="sr-only">{t("ui.novel.rank", { rank: formatNumber(rank) })}</span>
      <NovelCover src={coverUrl} title={title} alt="" sizes={COVER_SIZES.ranked} className="w-12 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 text-title-sm text-on-surface">{title}</span>
        {author && (
          <span className="truncate text-body-sm text-on-surface-variant">
            <bdi>{author}</bdi>
          </span>
        )}
        {stats && <span className="flex flex-wrap items-center gap-x-4 gap-y-1">{stats}</span>}
      </span>
    </Anchor>
  );
};

export default RankedItem;
