import { BellOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Dot from "../../../ui/Dot";
import Icon from "../../../ui/Icon";
import ProgressBar from "../../../ui/ProgressBar";
import { COVER_SIZES } from "../../../ui/novel/cover-sizes";
import NovelCover from "../../../ui/novel/NovelCover";
import { getTimeAgo } from "../../../utils/date";
import LibraryActions from "./LibraryActions";
import { continueHref, percentOf } from "./library-items";

/**
 * A novel in «مكتبتي» (docs/design/web-design-system.md §11.8 NovelRow, the app's library row): one link to the chapter
 * she stopped at, with a 64 cover, the title, the author, the chapters out since she last read («فصل جديد», after an
 * accent dot; the server's count), her progress (the accent bar and the percentage), and the chapter she is on with when
 * she read it. A crossed bell marks a novel whose new chapters don't notify her. The «⋮» sits outside the link.
 */
const LibraryRow = ({ item, onAddToList, onToggleNotifications, onRemove }) => {
  const { t } = useTranslation();
  const percent = percentOf(item);
  const newChapters = Number(item.newChaptersCount) || 0;
  const lastRead = item.lastReadAt ? t("library.lastRead", { time: getTimeAgo(item.lastReadAt) }) : null;
  const facts = [item.lastReadChapterTitle, lastRead].filter(Boolean).join(" · ");

  return (
    <div className="flex items-start gap-1">
      <Anchor href={continueHref(item)} className="relative flex min-w-0 flex-1 gap-3 rounded-input py-3 state-layer">
        <NovelCover src={item.coverImageUrl} title={item.title} alt="" sizes={COVER_SIZES.row} className="w-16 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 text-title-sm text-on-surface">{item.title}</span>
          {item.author?.displayName && (
            <span className="truncate text-body-sm text-on-surface-variant">
              <bdi>{item.author.displayName}</bdi>
            </span>
          )}
          {newChapters > 0 && (
            <span className="flex items-center gap-1.5 text-label-md text-on-surface">
              <Dot />
              {t("library.newChapters", { count: newChapters })}
            </span>
          )}
          {/* The percentage beside the bar says it in words, so the bar itself is only drawn. */}
          <span className="mt-1 flex items-center gap-3 md:max-w-sm">
            <span aria-hidden="true" className="min-w-0 flex-1">
              <ProgressBar value={percent} />
            </span>
            <span className="shrink-0 text-label-md text-on-surface-variant tabular-nums">
              {t("library.percent", { percent })}
            </span>
          </span>
          {(facts || item.notifyNewChapters === false) && (
            <span className="flex items-start gap-1 text-body-sm text-on-surface-variant">
              {item.notifyNewChapters === false && (
                <Icon icon={BellOff} size={14} label={t("library.muted")} className="mt-1" />
              )}
              <span className="line-clamp-2 min-w-0">{facts}</span>
            </span>
          )}
        </span>
      </Anchor>
      <div className="shrink-0 pt-2">
        <LibraryActions item={item} onAddToList={onAddToList} onToggleNotifications={onToggleNotifications} onRemove={onRemove} />
      </div>
    </div>
  );
};

export default LibraryRow;
