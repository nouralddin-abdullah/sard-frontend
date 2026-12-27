import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import MemberName from "../../../ui/MemberName";
import { formatNumber } from "../../../ui/format";
import NovelCover from "../../../ui/novel/NovelCover";
import { COVER_SIZES } from "../../../ui/novel/cover-sizes";
import { cx } from "../../../utils/cx";

/**
 * A ranked entry of the competition (the ranking, the winners): RankedItem's look (the rank by weight in a 32 column,
 * never medal colours, a 48 cover, the title on two lines, the stats), with the author's name a link of its own to her
 * profile. The row is not one anchor: the title's link is stretched over the row (DS §11.7, its ::before, so the whole
 * row is its touch target), and the author's link sits above it (relative z-10), never nested in it.
 */
const EntryRow = ({ rank, href, title, coverUrl, author, stats, className }) => {
  const { t } = useTranslation();
  const top = rank <= 3;
  const name = author?.displayName?.trim() || author?.userName || "";
  return (
    <div className={cx("relative flex items-center gap-3 rounded-input py-2 state-layer", className)}>
      <span
        aria-hidden="true"
        className={cx(
          "w-8 shrink-0 text-center tabular-nums",
          top ? "text-title-lg font-extrabold text-on-surface" : "text-title-md font-bold text-on-surface-variant"
        )}
      >
        {formatNumber(rank)}
      </span>
      <NovelCover src={coverUrl} title={title} alt="" sizes={COVER_SIZES.ranked} className="w-12 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <Anchor
          href={href}
          className="line-clamp-2 text-title-sm text-on-surface before:absolute before:inset-0 before:rounded-input"
        >
          <span className="sr-only">{t("ui.novel.rank", { rank: formatNumber(rank) })}، </span>
          {title}
        </Anchor>
        {name &&
          (author?.userName ? (
            <Anchor
              href={`/profile/${encodeURIComponent(author.userName)}`}
              className="relative z-10 max-w-full truncate text-body-sm text-on-surface-variant hit-target hover:text-on-surface hover:underline"
            >
              <MemberName name={name} badge={author.badge} />
            </Anchor>
          ) : (
            <span className="max-w-full truncate text-body-sm text-on-surface-variant">
              <MemberName name={name} badge={author?.badge} />
            </span>
          ))}
        {stats && <span className="flex flex-wrap items-center gap-x-4 gap-y-1">{stats}</span>}
      </span>
    </div>
  );
};

export default EntryRow;
