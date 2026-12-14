import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import { COVER_SIZES } from "./cover-sizes";
import NovelCover from "./NovelCover";

/**
 * A novel in a grid or shelf (docs/design/web-design-system.md §11.8): one <a href> around the cover, the title
 * (title-sm, two lines) and one meta line (the author, or the genre on genre pages). Hover lays the state layer over
 * the cover only. Never a nested link for the author. `reserveTitle` keeps two lines for the title even when it needs
 * one, so every tile of a shelf is one height and the shelf's skeleton matches it (no shift when it loads). The cover is
 * lazy unless `priority` (the page's main image) or `loading="eager"` (on the first screen, at the normal priority).
 */
const NovelTile = ({
  href,
  title,
  coverUrl,
  meta,
  sizes = COVER_SIZES.grid,
  priority = false,
  loading = "lazy",
  reserveTitle = false,
  className,
}) => (
  <Anchor href={href} className={cx("group block min-w-0 rounded-cover", className)}>
    <NovelCover src={coverUrl} title={title} alt="" sizes={sizes} priority={priority} loading={loading} className="w-full">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
      />
    </NovelCover>
    <span className={cx("mt-2 line-clamp-2 text-title-sm text-on-surface", reserveTitle && "min-h-[2lh]")}>{title}</span>
    {meta && (
      <span className="block truncate text-body-sm text-on-surface-variant">
        <bdi>{meta}</bdi>
      </span>
    )}
  </Anchor>
);

export default NovelTile;
