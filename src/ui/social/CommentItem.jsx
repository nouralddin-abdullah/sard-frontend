import { useState } from "react";
import { EllipsisVertical, Flag, Heart, Reply, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import { getTimeAgo } from "../../utils/date";
import Anchor from "../Anchor";
import Avatar from "../Avatar";
import Button from "../Button";
import Icon from "../Icon";
import IconButton from "../IconButton";
import MemberName from "../MemberName";
import Menu from "../Menu";
import MenuItem from "../MenuItem";
import Pill from "../Pill";
import { formatNumber } from "../format";

/**
 * A comment or a reply (docs/design/web-design-system.md §11.15, CommentItem): the avatar (40; 32 for a reply) at the
 * start, then the name (a link to the profile, title-sm) with the badge beside it, «الكاتب» on the novel's author's,
 * the time, the words (body-md, dir="auto", line breaks kept) and an attached picture, then the actions: the like (a
 * heart with the count; filled once liked, in on-surface, never red; her own comment shows the count only), «رد» and
 * «⋮» (report someone else's, delete her own: the owner confirms). An attached picture that can't load is left out. The
 * same piece for the reader's comments and, later, a profile's posts.
 */
const CommentItem = ({
  comment,
  reply = false,
  own = false,
  byAuthor = false,
  liking = false,
  onLike,
  onReply,
  onDelete,
  onReport,
  className,
}) => {
  const { t } = useTranslation();
  const user = comment.user ?? {};
  const name = user.displayName?.trim() || user.userName || t("comments.someone");
  const likes = Number(comment.likesCount) || 0;
  const liked = Boolean(comment.isLikedByCurrentUser);
  const profile = user.userName ? `/profile/${encodeURIComponent(user.userName)}` : null;
  const [brokenImage, setBrokenImage] = useState(null);
  const image = comment.attachedImageUrl && comment.attachedImageUrl !== brokenImage ? comment.attachedImageUrl : null;
  const avatar = <Avatar src={user.profilePhoto} name={name} size={reply ? 32 : 40} decorative frame={user.frame} />;
  const pending = String(comment.id).startsWith("temp-");

  return (
    <article className={cx("flex gap-3 py-3", className)} aria-busy={pending || undefined}>
      {profile ? (
        <Anchor href={profile} tabIndex={-1} aria-hidden="true" className="relative shrink-0 self-start rounded-full hit-target">
          {avatar}
        </Anchor>
      ) : (
        <span className="shrink-0 self-start">{avatar}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {profile ? (
            <Anchor href={profile} className="relative min-w-0 truncate text-title-sm text-on-surface hit-target hover:underline">
              <MemberName name={name} badge={user.badge} />
            </Anchor>
          ) : (
            <span className="min-w-0 truncate text-title-sm text-on-surface">
              <MemberName name={name} badge={user.badge} />
            </span>
          )}
          {byAuthor && <Pill>{t("comments.author")}</Pill>}
          <span className="text-body-sm text-on-surface-variant">{pending ? t("comments.sending") : getTimeAgo(comment.createdAt)}</span>
        </div>
        {comment.content && (
          <p dir="auto" className="mt-1 text-body-md break-words whitespace-pre-line text-on-surface">
            {comment.content}
          </p>
        )}
        {image && (
          <span className="relative mt-2 inline-block max-w-full overflow-hidden rounded-input image-frame">
            <img
              src={image}
              alt={t("comments.image")}
              loading="lazy"
              decoding="async"
              onError={() => setBrokenImage(image)}
              className={cx("block h-auto max-w-full object-cover", reply ? "max-h-24" : "max-h-60")}
            />
          </span>
        )}
        <div className="mt-1 flex items-center gap-1 text-on-surface-variant">
          {own || !onLike ? (
            <span className="inline-flex h-10 items-center gap-1 text-label-md">
              <Icon icon={Heart} size={16} />
              <span aria-hidden="true" className="tabular-nums">
                {formatNumber(likes)}
              </span>
              <span className="sr-only">{t("comments.likes", { count: likes, formatted: formatNumber(likes) })}</span>
            </span>
          ) : (
            <button
              type="button"
              aria-pressed={liked}
              aria-label={t("comments.like", { count: likes, formatted: formatNumber(likes) })}
              disabled={liking || pending}
              onClick={onLike}
              className={cx(
                "relative -ms-3 inline-flex h-10 items-center gap-1 rounded-full px-3 text-label-md state-layer hit-target",
                liked ? "text-on-surface" : "text-on-surface-variant"
              )}
            >
              <Icon icon={Heart} size={16} className={cx(liked && "fill-current")} />
              <span className="tabular-nums">{formatNumber(likes)}</span>
            </button>
          )}
          {onReply && !pending && (
            <Button variant="text" size="compact" icon={Reply} mirror onClick={onReply} className="text-on-surface-variant">
              {t("comments.reply")}
            </Button>
          )}
          {!pending && (own ? onDelete : onReport) && (
            <Menu
              label={t("comments.actions")}
              trigger={(props) => (
                <IconButton icon={EllipsisVertical} size="compact" label={t("comments.actions")} className="ms-auto" {...props} />
              )}
            >
              {own ? (
                <MenuItem icon={Trash2} destructive onSelect={onDelete}>
                  {t("comments.delete")}
                </MenuItem>
              ) : (
                <MenuItem icon={Flag} onSelect={onReport}>
                  {t("comments.report")}
                </MenuItem>
              )}
            </Menu>
          )}
        </div>
      </div>
    </article>
  );
};

export default CommentItem;
