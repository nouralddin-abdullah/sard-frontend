import { Eye, EyeOff, ListOrdered, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Pill from "../../ui/Pill";
import { formatCompact, formatScore } from "../../ui/format";
import NovelCover from "../../ui/novel/NovelCover";
import Stat from "../../ui/novel/Stat";
import StatusPill from "../../ui/novel/StatusPill";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import { getTimeAgo } from "../../utils/date";
import { translateGenre } from "../../utils/translate-genre";
import { isHidden, workStatus } from "../../pages/work/studio/works-filter.js";

/**
 * One of her novels in the studio's grid (docs/design/page-inventory.md Phase 5A; the app's WorkTile): the cover and
 * the title open its page in the studio (one link, stretched over the card, DS §11.7); then «مخفية» for a novel hidden
 * from readers (#76) and the status as the API gives it, its genres, her published chapters, views and rating (once
 * rated), when it last changed, and «صفحة الرواية», its public page (a second link, above the stretched one). Hover
 * lays the state layer over the cover only (NovelTile's way).
 */
const WorkCard = ({ work, priority = false }) => {
  const { t } = useTranslation();
  const status = workStatus(work);
  const hidden = isHidden(work);
  const chapters = Number(work?.chapterCount ?? work?.chaptersCount ?? 0) || 0;
  const views = Number(work?.totalViews ?? 0) || 0;
  const score = Number(work?.totalAverageScore ?? 0) || 0;
  const genres = (work?.genresList ?? [])
    .map((genre) => translateGenre(genre?.name))
    .filter(Boolean)
    .join("، ");

  return (
    <article data-testid={`work-card-${work?.id ?? "unknown"}`} className="group relative flex min-w-0 flex-col">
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
      <Anchor
        href={`/dashboard/works/${work.id}/edit`}
        dir="auto"
        className="mt-2 line-clamp-2 text-start text-title-sm text-on-surface before:absolute before:inset-0 before:rounded-cover"
      >
        {work?.title || t("workPage.edit.header.untitled")}
      </Anchor>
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
      {genres && <span className="mt-1 truncate text-body-sm text-on-surface-variant">{genres}</span>}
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
        {score > 0 && (
          <Stat icon={Star} value={formatScore(score)} label={t("studio.work.rating", { score: formatScore(score) })} />
        )}
      </span>
      {work?.lastUpdatedAt && (
        <span className="mt-1 block truncate text-body-sm text-on-surface-variant">
          {t("studio.work.updated", { when: getTimeAgo(work.lastUpdatedAt) })}
        </span>
      )}
      {work?.slug && (
        <Button variant="text" size="compact" href={`/novel/${work.slug}`} className="relative z-10 -ms-3 mt-1 self-start">
          {t("studio.edit.novelPage")}
        </Button>
      )}
    </article>
  );
};

export default WorkCard;
