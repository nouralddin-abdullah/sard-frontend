import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import { COVER_SIZES } from "./cover-sizes";
import NovelCover from "./NovelCover";

/**
 * A novel in a list (search results, the library, reading lists; docs/design/web-design-system.md §11.8): one <a> row
 * with a 64 cover at the start, then the title (two lines), the author, an optional synopsis (search; two lines) and a
 * row of stats. Actions (a «⋮» menu) go in `actions`, outside the link.
 */
const NovelRow = ({ href, title, coverUrl, author, synopsis, stats, actions, className }) => (
  <div className={cx("flex items-start gap-1", className)}>
    <Anchor href={href} className="relative flex min-w-0 flex-1 gap-3 rounded-input py-3 state-layer">
      <NovelCover src={coverUrl} title={title} alt="" sizes={COVER_SIZES.row} className="w-16 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-2 text-title-sm text-on-surface">{title}</span>
        {author && (
          <span className="truncate text-body-sm text-on-surface-variant">
            <bdi>{author}</bdi>
          </span>
        )}
        {synopsis && <span className="line-clamp-2 text-body-md text-on-surface-variant">{synopsis}</span>}
        {stats && <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">{stats}</span>}
      </span>
    </Anchor>
    {actions && <div className="shrink-0 pt-2">{actions}</div>}
  </div>
);

export default NovelRow;
