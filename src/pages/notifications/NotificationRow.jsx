import {
  Award,
  Bell,
  BookOpen,
  BookmarkCheck,
  Flag,
  Gift,
  Heart,
  MessageCircle,
  MessageCircleReply,
  Star,
  UserPlus,
  Zap,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import BadgePicture from "../../ui/BadgePicture";
import Button from "../../ui/Button";
import Dot from "../../ui/Dot";
import Icon from "../../ui/Icon";
import NameBadge from "../../ui/NameBadge";
import NovelCover from "../../ui/novel/NovelCover";
import { cx } from "../../utils/cx";
import { getTimeAgo, toUtcIso } from "../../utils/date";
import { notificationHref, splitActor } from "./notification-list";

// The kind badge's icon (the app's _KindGlyph): a filled heart for likes, a filled star for reviews, Lucide for the rest.
const KINDS = {
  LikeOnComment: { icon: Heart, filled: true },
  LikeOnPost: { icon: Heart, filled: true },
  LikeOnReview: { icon: Heart, filled: true },
  ReviewOnNovel: { icon: Star, filled: true },
  NewFollower: { icon: UserPlus },
  ReplyToComment: { icon: MessageCircleReply, mirror: true },
  ReadingListFollowed: { icon: BookmarkCheck },
  NewChapterInLibrary: { icon: BookOpen },
  CommentOnChapter: { icon: MessageCircle },
  CommentOnPost: { icon: MessageCircle },
  GiftReceived: { icon: Gift },
  PrivilegeSubscribed: { icon: Zap },
  BadgeEarned: { icon: Award },
};

/**
 * One notification (docs/design/web-design-system.md §11.15): a 48 picture (the actor's avatar; a new chapter's novel
 * cover; an earned badge's own picture) with a 20 kind badge at its bottom-inline-end, the sentence (the actor's name in
 * 700, with the badge they wear; on-surface 500 while unread, on-surface-variant once read; three lines at most), the
 * time, and the accent dot at the end while unread (the link's name ends with «غير مقروء» then). The whole row is one
 * link to where the notification leads (notificationHref): its ::before covers the row, so the row is its touch target
 * and its focus ring. Opening it marks it read. A gift's message from its sender shows under the sentence (#31) with
 * «إبلاغ عن الرسالة», which sits above the link and reports the message by the gift's id.
 */
const NotificationRow = ({ notification, onOpen, onReport }) => {
  const { t } = useTranslation();
  const unread = !notification.isRead;
  const kind = KINDS[notification.type] ?? { icon: Bell };
  const { name, rest } = splitActor(notification);
  const novelCover = notification.type === "NewChapterInLibrary";
  // Sard tells her of a badge she earned: the picture is the badge's small one, whole, not a face in a circle.
  const badgePicture = notification.type === "BadgeEarned" && notification.actorProfilePhoto;
  const giftMessage = notification.type === "GiftReceived" ? notification.giftMessage : null;
  const canReport = Boolean(giftMessage) && Boolean(notification.giftTransactionId);
  const iso = toUtcIso(notification.createdAt);

  return (
    <div className="relative flex items-start gap-3 rounded-input px-2 py-3 state-layer">
      <span className="relative shrink-0">
        {novelCover ? (
          <NovelCover src={notification.actorProfilePhoto} title={notification.actorDisplayName} alt="" sizes="48px" className="w-12" />
        ) : badgePicture ? (
          <BadgePicture src={badgePicture} className="size-12" />
        ) : (
          <Avatar src={notification.actorProfilePhoto} name={notification.actorDisplayName} size={48} decorative frame={notification.frame} />
        )}
        <span
          aria-hidden="true"
          className="absolute -end-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-surface-container-highest text-on-surface ring-2 ring-surface"
        >
          <Icon icon={kind.icon} size={12} mirror={kind.mirror} className={cx(kind.filled && "fill-current")} />
        </span>
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={cx("line-clamp-3 text-body-md break-words", unread ? "font-medium text-on-surface" : "text-on-surface-variant")}>
          <Anchor
            href={notificationHref(notification)}
            onClick={() => onOpen(notification)}
            className="outline-hidden before:absolute before:inset-0 before:rounded-input focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent"
          >
            {name && <bdi className="font-bold text-on-surface">{name}</bdi>}
            {name && <NameBadge badge={notification.badge} inline />}
            {rest}
            {unread && <span className="sr-only">{`، ${t("ui.unread")}`}</span>}
          </Anchor>
        </p>
        {giftMessage && (
          <p
            dir="auto"
            title={giftMessage}
            className="line-clamp-6 w-fit max-w-full rounded-input bg-surface-container-high px-3 py-2 text-body-sm break-words whitespace-pre-line text-on-surface"
          >
            {giftMessage}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2">
          <time dateTime={iso ?? undefined} className="text-body-sm text-on-surface-variant">
            {getTimeAgo(notification.createdAt)}
          </time>
          {canReport && (
            <Button
              variant="text"
              size="compact"
              icon={Flag}
              className="z-10 -my-1"
              onClick={() => onReport({ type: "GiftMessage", id: notification.giftTransactionId })}
            >
              {t("notifications.reportMessage")}
            </Button>
          )}
        </div>
      </div>

      <span className="flex h-[1lh] shrink-0 items-center text-body-md">
        {/* The link says «غير مقروء» to screen readers; the dot is what the eye sees. */}
        {unread ? <Dot /> : <span aria-hidden="true" className="size-2" />}
      </span>
    </div>
  );
};

export default NotificationRow;
