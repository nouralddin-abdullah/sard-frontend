import { useState } from "react";
import { EllipsisVertical, Eye, Flag, Heart, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import MemberName from "../../../ui/MemberName";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import Pill from "../../../ui/Pill";
import StarRating from "../../../ui/StarRating";
import { formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import { getTimeAgo } from "../../../utils/date";

/**
 * A review (docs/design/web-design-system.md §11.15, ReviewItem): a 40 avatar, the reviewer's name (a link to the
 * profile), «مراجعتك» on her own, the time, the stars (14) under the name, the text in body-lg with dir="auto" (a spoiler
 * stays hidden behind a button until she asks for it), then the like (a heart with the count; filled once liked, in
 * on-surface, not red) and «⋮»: delete her own review (confirmed by the page), report someone else's.
 */
const ReviewItem = ({ review, reviewer, own = false, liked, canLike, onLike, onDelete, onReport }) => {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  const name = reviewer?.displayName?.trim() || t("novel.reviews.someone");
  const hidden = review.isSpoiler && !revealed;
  const likes = Number(review.likeCount) || 0;
  const content = String(review.content ?? "").trim();

  return (
    <article className="flex gap-3 py-4">
      {reviewer?.userName ? (
        <Anchor href={`/profile/${encodeURIComponent(reviewer.userName)}`} tabIndex={-1} aria-hidden="true" className="shrink-0">
          <Avatar src={reviewer.profilePhoto} name={name} size={40} decorative frame={reviewer.frame} />
        </Anchor>
      ) : (
        <Avatar src={reviewer?.profilePhoto} name={name} size={40} decorative frame={reviewer?.frame} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {reviewer?.userName ? (
            <Anchor
              href={`/profile/${encodeURIComponent(reviewer.userName)}`}
              className="relative min-w-0 truncate text-title-sm text-on-surface hit-target hover:underline"
            >
              <MemberName name={name} badge={reviewer.badge} />
            </Anchor>
          ) : (
            <span className="min-w-0 truncate text-title-sm text-on-surface">
              <MemberName name={name} badge={reviewer?.badge} />
            </span>
          )}
          {own && <Pill>{t("novel.reviews.yours")}</Pill>}
          <span className="text-body-sm text-on-surface-variant">{getTimeAgo(review.createdAt)}</span>
        </div>
        <StarRating value={review.totalAverageScore} size={14} className="mt-1" />
        {content &&
          (hidden ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="relative mt-2 flex w-full items-center gap-2 rounded-input bg-surface-container-high px-4 py-3 text-start text-body-md text-on-surface state-layer"
            >
              <Icon icon={Eye} size={20} />
              {t("novel.reviews.spoiler")}
            </button>
          ) : (
            <p dir="auto" className="mt-2 text-body-lg break-words whitespace-pre-line text-on-surface">
              {content}
            </p>
          ))}
        <div className="mt-1 flex items-center gap-1 text-on-surface-variant">
          {canLike ? (
            <button
              type="button"
              aria-pressed={liked}
              aria-label={t("novel.reviews.like", { count: likes, formatted: formatNumber(likes) })}
              onClick={onLike}
              className={cx(
                "relative -ms-3 inline-flex h-10 items-center gap-1 rounded-full px-3 text-label-md state-layer hit-target",
                liked ? "text-on-surface" : "text-on-surface-variant"
              )}
            >
              <Icon icon={Heart} size={16} className={cx(liked && "fill-current")} />
              <span className="tabular-nums">{formatNumber(likes)}</span>
            </button>
          ) : (
            <span className="inline-flex h-10 items-center gap-1 text-label-md">
              <Icon icon={Heart} size={16} />
              <span aria-hidden="true" className="tabular-nums">
                {formatNumber(likes)}
              </span>
              <span className="sr-only">{t("novel.reviews.likes", { count: likes, formatted: formatNumber(likes) })}</span>
            </span>
          )}
          {(own ? onDelete : onReport) && (
            <Menu
              label={t("novel.reviews.actions")}
              trigger={(props) => (
                <IconButton icon={EllipsisVertical} size="compact" label={t("novel.reviews.actions")} className="ms-auto" {...props} />
              )}
            >
              {own ? (
                <MenuItem icon={Trash2} destructive onSelect={onDelete}>
                  {t("novel.reviews.deleteMine")}
                </MenuItem>
              ) : (
                <MenuItem icon={Flag} onSelect={onReport}>
                  {t("novel.reviews.report")}
                </MenuItem>
              )}
            </Menu>
          )}
        </div>
      </div>
    </article>
  );
};

export default ReviewItem;
