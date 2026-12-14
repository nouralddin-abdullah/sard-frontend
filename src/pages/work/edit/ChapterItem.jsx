import { CalendarClock, EllipsisVertical, Eye, GripVertical, Lock, MessageSquare, PenLine, SquarePen, Trash2, WholeWord } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import Pill from "../../../ui/Pill";
import { formatCompact, formatDate, formatDayTime } from "../../../ui/format";
import Stat from "../../../ui/novel/Stat";
import { cx } from "../../../utils/cx";
import { chapterKind, chapterTimeline } from "../studio/chapter-list.js";

/** «مسودة» or «مجدول» (a draft that publishes itself, #77): a quiet pill, never the accent (a fact, not a place). */
const KindPill = ({ kind }) => {
  const { t } = useTranslation();
  if (kind === "published") return null;
  return (
    <Pill icon={kind === "scheduled" ? CalendarClock : PenLine}>
      {kind === "scheduled" ? t("studio.chapters.scheduled") : t("studio.chapters.draft")}
    </Pill>
  );
};

/**
 * A chapter in the work page's list (docs/design/page-inventory.md Phase 5A; the app's workspace row and DS §11.8's
 * ChapterRow): the handle to drag it by (or move it with the arrows) when the list can be reordered, its own title as a
 * link to the chapter editor (the whole row), «مسودة» or «مجدول», when it came out, was written or will publish
 * itself, its early-access lock (#94: when it opens to everyone, for subscribers only, or just locked), then its views
 * and comments once published and its words once the server has counted them (#77; nothing until then, never «0»).
 * «⋮» holds «تعديل الفصل» and «حذف الفصل» (confirmed by the page). `lock` is the lock's words, from the page.
 */
const ChapterItem = ({
  chapter,
  title,
  href,
  lock,
  reorderable,
  dragging,
  handleRef,
  onHandlePointerDown,
  onHandleKeyDown,
  handleHintId,
  onDelete,
  style,
  now,
}) => {
  const { t } = useTranslation();
  const kind = chapterKind(chapter);
  const timeline = chapterTimeline(chapter, now);
  let dateText = null;
  let dateTime = null;
  if (timeline.kind === "scheduled") {
    dateText = t("studio.chapters.publishesOn", { when: formatDayTime(timeline.at, now) });
    dateTime = timeline.at;
  } else if (timeline.kind === "due") dateText = t("studio.chapters.publishesSoon");
  else if (timeline.kind === "dated") {
    const date = formatDate(timeline.at);
    dateText = timeline.label ? `${timeline.label} ${date}` : date;
    dateTime = timeline.at;
  }
  const views = Number(chapter.viewsCount ?? 0) || 0;
  const comments = Number(chapter.totalCommentsCount ?? 0) || 0;
  const words = Number.isFinite(chapter.wordsCount) ? chapter.wordsCount : null;

  return (
    <li
      data-testid={`chapter-card-${chapter.id}-container`}
      style={style}
      className={cx(
        "relative flex items-start gap-1 py-3 pe-0 state-layer",
        reorderable ? "ps-0" : "ps-4",
        dragging
          ? "z-10 rounded-input bg-surface-container-high shadow-floating"
          : "transition-transform duration-150 ease-out-cubic"
      )}
    >
      {reorderable && (
        <button
          ref={handleRef}
          type="button"
          aria-label={t("studio.chapters.handle", { title })}
          aria-describedby={handleHintId}
          onPointerDown={onHandlePointerDown}
          onKeyDown={onHandleKeyDown}
          className={cx(
            "relative z-10 inline-flex size-12 shrink-0 touch-none items-center justify-center rounded-full text-on-surface-variant state-layer",
            dragging ? "cursor-grabbing" : "cursor-grab"
          )}
        >
          <Icon icon={GripVertical} size={20} />
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <Anchor
          href={href}
          dir="auto"
          className="line-clamp-2 text-start text-title-sm text-on-surface before:absolute before:inset-0"
        >
          {title}
        </Anchor>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-on-surface-variant">
          <KindPill kind={kind} />
          {dateText && (dateTime ? <time dateTime={dateTime}>{dateText}</time> : <span>{dateText}</span>)}
          {lock && (
            <span className="inline-flex items-center gap-1">
              <Icon icon={Lock} size={16} />
              {lock}
            </span>
          )}
        </p>
        {(kind === "published" || comments > 0 || words !== null) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {kind === "published" && (
              <Stat
                icon={Eye}
                value={formatCompact(views)}
                label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
              />
            )}
            {(kind === "published" || comments > 0) && (
              <Stat
                icon={MessageSquare}
                value={formatCompact(comments)}
                label={t("studio.chapters.comments", { count: comments, formatted: formatCompact(comments) })}
              />
            )}
            {words !== null && (
              <Stat
                icon={WholeWord}
                value={formatCompact(words)}
                label={t("studio.work.words", { count: words, formatted: formatCompact(words) })}
              />
            )}
          </p>
        )}
      </div>
      <span className="relative z-10 shrink-0">
        <Menu
          label={t("studio.chapters.actions", { title })}
          trigger={(props) => (
            <IconButton
              icon={EllipsisVertical}
              label={t("studio.chapters.actions", { title })}
              data-testid={`chapter-card-${chapter.id}-menu-trigger`}
              {...props}
            />
          )}
        >
          <MenuItem icon={SquarePen} href={href}>
            {t("studio.chapters.edit")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={Trash2} destructive onSelect={() => onDelete(chapter)}>
            {t("studio.chapters.delete")}
          </MenuItem>
        </Menu>
      </span>
    </li>
  );
};

export default ChapterItem;
