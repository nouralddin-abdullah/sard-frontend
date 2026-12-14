import { Eye, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import { formatCompact } from "../format";
import Icon from "../Icon";

/**
 * A chapter in a list (docs/design/web-design-system.md §11.8): one <a href> at least 56 tall, the chapter's own title
 * (body-lg, two lines; on-surface-variant once read) at the start; at the end the date («منذ 3 أيام»), a lock for a
 * locked chapter and the views where shown. The current chapter steps up to surface-container-high with a 3px accent
 * bar on its inline-start edge, «تقرأ الآن» under the title and aria-current="true". The site adds no number of its own.
 * `onClick` runs before the link is followed (it may prevent it: an early-access chapter opens the subscription sheet).
 */
const ChapterRow = ({
  href,
  title,
  date,
  dateTime,
  locked = false,
  views,
  read = false,
  current = false,
  onClick,
  className,
}) => {
  const { t } = useTranslation();
  return (
    <Anchor
      href={href}
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      className={cx(
        "relative flex min-h-14 items-center gap-3 px-4 py-3 state-layer",
        current && "bg-surface-container-high",
        className
      )}
    >
      {current && <span aria-hidden="true" className="absolute inset-y-0 start-0 w-0.75 bg-accent" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cx("line-clamp-2 text-body-lg", read && !current ? "text-on-surface-variant" : "text-on-surface")}
        >
          {title}
        </span>
        {current && <span className="text-label-md text-accent-text">{t("ui.novel.readingNow")}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-3 text-body-sm text-on-surface-variant">
        {views !== undefined && views !== null && (
          <span className="inline-flex items-center gap-1">
            <Icon icon={Eye} size={16} />
            <span aria-hidden="true">{formatCompact(views)}</span>
            <span className="sr-only">{t("ui.novel.views", { count: views, formatted: formatCompact(views) })}</span>
          </span>
        )}
        {date && (dateTime ? <time dateTime={dateTime}>{date}</time> : <span>{date}</span>)}
        {locked && <Icon icon={Lock} size={16} label={t("ui.novel.locked")} />}
      </span>
    </Anchor>
  );
};

export default ChapterRow;
