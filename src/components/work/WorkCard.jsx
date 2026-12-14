import { Eye, EyeOff, ListOrdered } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import Pill from "../../ui/Pill";
import { formatCompact } from "../../ui/format";
import NovelCover from "../../ui/novel/NovelCover";
import Stat from "../../ui/novel/Stat";
import StatusPill from "../../ui/novel/StatusPill";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { getTimeAgo } from "../../utils/date";
import { isHidden, workStatus } from "../../pages/work/studio/works-filter.js";

/**
 * One of her novels in the studio's grid (docs/design/page-inventory.md Phase 5A; the app's WorkTile): one link to its
 * page in the studio around the cover, the title, «مخفية» for a novel hidden from readers (#76) and the status as the
 * API gives it (StatusPill: «مستمرة», «مكتملة», «متوقفة»), her published chapters and views, and when it last changed.
 * Hover lays the state layer over the cover only (NovelTile's way).
 */
const WorkCard = ({ work, priority = false }) => {
  const { t } = useTranslation();
  const status = workStatus(work);
  const hidden = isHidden(work);
  const chapters = Number(work?.chapterCount ?? work?.chaptersCount ?? 0) || 0;
  const views = Number(work?.totalViews ?? 0) || 0;

  return (
    <Anchor
      href={`/dashboard/works/${work.id}/edit`}
      data-testid={`work-card-${work?.id ?? "unknown"}`}
      className="group block min-w-0 rounded-cover"
    >
      <NovelCover
        src={work?.coverImageUrl}
        title={work?.title}
        alt=""
        sizes={COVER_SIZES.grid}
        priority={priority}
        className="w-full"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8 group-active:opacity-12"
        />
      </NovelCover>
      <span dir="auto" className="mt-2 line-clamp-2 text-title-sm text-on-surface">
        {work?.title || t("workPage.edit.header.untitled")}
      </span>
      {(hidden || status) && (
        <span className="mt-1 flex flex-wrap gap-1">
          {hidden && (
            <Pill icon={EyeOff}>
              <span aria-hidden="true">{t("studio.work.hidden")}</span>
              <span className="sr-only">{t("studio.work.hiddenLabel")}</span>
            </Pill>
          )}
          <StatusPill status={status} />
        </span>
      )}
      <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <Stat
          icon={ListOrdered}
          value={formatCompact(chapters)}
          label={t("studio.work.chapters", { count: chapters, formatted: formatCompact(chapters) })}
        />
        <Stat
          icon={Eye}
          value={formatCompact(views)}
          label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
        />
      </span>
      {work?.lastUpdatedAt && (
        <span className="mt-1 block truncate text-body-sm text-on-surface-variant">
          {t("studio.work.updated", { when: getTimeAgo(work.lastUpdatedAt) })}
        </span>
      )}
    </Anchor>
  );
};

export default WorkCard;
