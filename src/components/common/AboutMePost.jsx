import { Suspense, lazy, useRef, useState } from "react";
import { BookmarkPlus, EllipsisVertical, Heart, MessageSquare, Share2, Star, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useDeletePost } from "../../hooks/post/useDeletePost";
import { useLikePost, useUnlikePost } from "../../hooks/post/useLikePost";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import MemberName from "../../ui/MemberName";
import Menu from "../../ui/Menu";
import MenuItem from "../../ui/MenuItem";
import MenuSeparator from "../../ui/MenuSeparator";
import NovelCover from "../../ui/novel/NovelCover";
import { errorMessage } from "../../ui/error-message";
import { formatCompact, formatNumber, formatScore } from "../../ui/format";
import { cx } from "../../utils/cx";
import { getTimeAgo } from "../../utils/date";
import AuthRequiredModal from "./AuthRequiredModal";

// The sheets a post opens load when first opened.
const PostCommentPanel = lazy(() => import("./PostCommentPanel"));
const ShareModal = lazy(() => import("./ShareModal"));
const AddNovelToReadingListModal = lazy(() => import("../novel/AddNovelToReadingListModal"));

/** A like or comments button of the actions row: a 16 icon and the count, 40 tall in a 48 touch target. */
const ActionButton = ({ icon, count, label, pressed, filled = false, onClick }) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed}
    onClick={onClick}
    className={cx(
      "relative inline-flex h-10 min-w-10 items-center gap-1 rounded-full px-3 text-label-md state-layer hit-target",
      filled ? "text-on-surface" : "text-on-surface-variant"
    )}
  >
    <Icon icon={icon} size={16} className={cx(filled && "fill-current")} />
    <span aria-hidden="true" className="tabular-nums">
      {formatCompact(count)}
    </span>
  </button>
);

/**
 * A profile post (docs/design/page-inventory.md Phase 3B; the app's PostCard): the author's avatar (40) and name (links
 * to the profile), when, and «⋮» (share; on her own post, delete, confirmed); the words (body-md, dir="auto", line
 * breaks kept), the picture (left out when it can't load) and the attached novel (a link to it, with «أضف إلى قائمة»
 * beside it); then the like (a heart with the count, filled in on-surface once liked, never red) and the comments
 * (they open in a sheet, PostCommentPanel, unless `onComments` says otherwise: the post's own sheet starts a comment
 * instead).
 *
 * The same requests as before: like and unlike (optimistic, back with the API's reason when refused; a guest is asked
 * to sign in), delete (DELETE /api/posts/{id}), and the share link /profile/{userName}?post={id}, which opens this post
 * on its profile. The props are the old component's, plus `onComments`, `onDeleted` and `focusAfterDelete` (a function
 * giving the element that takes focus once the delete's confirm closes, since its «⋮» goes with the post: the next
 * post in a feed, the page's h1 from the post's own sheet). The card itself can take focus (tabIndex -1, data-post).
 */
const AboutMePost = ({
  content,
  postId,
  author,
  createdAt,
  attachedImage,
  attachedNovel,
  likesCount = 0,
  commentsCount = 0,
  isLiked = false,
  onComments,
  onDeleted,
  focusAfterDelete,
  className,
}) => {
  const { t } = useTranslation();
  const { data: me } = useGetLoggedInUser();
  const member = me?.id ? me : null;
  const { mutate: likePost } = useLikePost();
  const { mutate: unlikePost } = useUnlikePost();
  const deletePost = useDeletePost();

  // The like and the counts follow the server's values when they change (a refetch), and move at once on a tap.
  const [liked, setLiked] = useState(Boolean(isLiked));
  const [likes, setLikes] = useState(Number(likesCount) || 0);
  const [comments, setComments] = useState(Number(commentsCount) || 0);
  const [from, setFrom] = useState({ isLiked, likesCount, commentsCount });
  if (from.isLiked !== isLiked || from.likesCount !== likesCount || from.commentsCount !== commentsCount) {
    setFrom({ isLiked, likesCount, commentsCount });
    setLiked(Boolean(isLiked));
    setLikes(Number(likesCount) || 0);
    setComments(Number(commentsCount) || 0);
  }

  // Each sheet renders from its first opening on, so it can close with its animation and give focus back.
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [opened, setOpened] = useState({});
  const open = (name, setter) => {
    setOpened((current) => (current[name] ? current : { ...current, [name]: true }));
    setter(true);
  };
  const [authAction, setAuthAction] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  // A picture whose address is dead is left out (the post still has its words or its novel).
  const [brokenImage, setBrokenImage] = useState(null);
  const picture = attachedImage && attachedImage !== brokenImage ? attachedImage : null;
  const askToSignIn = (action) => {
    setAuthAction(action);
    setAuthOpen(true);
  };

  const own = Boolean(member) && (member.id === author?.userId || member.id === author?.id);
  const name = author?.displayName?.trim() || author?.userName || t("comments.someone");
  const profile = author?.userName ? `/profile/${encodeURIComponent(author.userName)}` : null;
  const shareUrl = `${window.location.origin}/profile/${encodeURIComponent(author?.userName ?? "")}?post=${postId}`;
  const shareTitle = author?.displayName ? t("profile.posts.shareTitle", { name: author.displayName }) : t("profile.posts.shareTitleNoName");

  const toggleLike = () => {
    if (!member) {
      askToSignIn(t("profile.posts.likeAuth"));
      return;
    }
    const before = { liked, likes };
    const next = !liked;
    setLiked(next);
    setLikes(Math.max(0, likes + (next ? 1 : -1)));
    const undo = (error) => {
      setLiked(before.liked);
      setLikes(before.likes);
      toast.error(errorMessage(error) ?? t("profile.posts.likeFailed"));
    };
    if (next) likePost(postId, { onError: undo });
    else unlikePost(postId, { onError: undo });
  };

  // The system's share sheet where there is one (phones), else the share sheet with the links and «نسخ الرابط».
  const share = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, text: content?.slice(0, 150) || shareTitle, url: shareUrl });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    open("share", setShareOpen);
  };

  // Set once the post is deleted: the confirm then gives focus to `focusAfterDelete`'s element, not to the gone «⋮».
  const deleted = useRef(false);

  const confirmDelete = () => {
    deletePost.mutate(postId, {
      onSuccess: () => {
        deleted.current = true;
        setDeleteOpen(false);
        toast.success(t("profile.posts.deleted"));
        onDeleted?.();
      },
      onError: (error) => toast.error(errorMessage(error) ?? t("profile.posts.deleteFailed")),
    });
  };

  const addToList = () => {
    if (!member) askToSignIn(t("profile.posts.addAuth"));
    else open("add", setAddOpen);
  };

  const avatar = <Avatar src={author?.profilePhoto} name={name} size={40} decorative frame={author?.frame} />;
  const novel = attachedNovel;
  const reviewCount = Number(novel?.reviewCount) || 0;

  return (
    <article data-post={postId} tabIndex={-1} className={cx("flex gap-3 py-4", className)}>
      {profile ? (
        <Anchor href={profile} tabIndex={-1} aria-hidden="true" className="relative shrink-0 self-start rounded-full hit-target">
          {avatar}
        </Anchor>
      ) : (
        <span className="shrink-0 self-start">{avatar}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
            {profile ? (
              <Anchor href={profile} className="relative min-w-0 truncate text-title-sm text-on-surface hit-target hover:underline">
                <MemberName name={name} badge={author.badge} />
              </Anchor>
            ) : (
              <span className="min-w-0 truncate text-title-sm text-on-surface">
                <MemberName name={name} badge={author?.badge} />
              </span>
            )}
            <span className="text-body-sm text-on-surface-variant">{getTimeAgo(createdAt)}</span>
          </div>
          <Menu
            label={t("profile.posts.actions")}
            trigger={(props) => <IconButton icon={EllipsisVertical} size="compact" label={t("profile.posts.actions")} {...props} />}
          >
            <MenuItem icon={Share2} onSelect={share}>
              {t("profile.posts.share")}
            </MenuItem>
            {own && (
              <>
                <MenuSeparator />
                <MenuItem icon={Trash2} destructive onSelect={() => open("delete", setDeleteOpen)}>
                  {t("profile.posts.delete")}
                </MenuItem>
              </>
            )}
          </Menu>
        </div>

        {/* A post may have only a picture or a novel: its content is then "". */}
        {content && (
          <p dir="auto" className="text-body-md break-words whitespace-pre-wrap text-on-surface">
            {content}
          </p>
        )}

        {picture && (
          <span className="relative mt-2 block overflow-hidden rounded-input bg-surface-container-highest image-frame">
            <img
              src={picture}
              alt={t("profile.posts.image")}
              loading="lazy"
              decoding="async"
              onError={() => setBrokenImage(picture)}
              className="block max-h-80 w-full object-cover"
            />
          </span>
        )}

        {novel?.slug && (
          <div className="mt-2 flex items-center gap-1 rounded-card bg-surface-container pe-1">
            <Anchor
              href={`/novel/${encodeURIComponent(novel.slug)}`}
              className="relative flex min-w-0 flex-1 items-center gap-3 rounded-card p-3 state-layer"
            >
              <NovelCover src={novel.coverImageUrl} title={novel.title} alt="" sizes="48px" className="w-12 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-label-md text-on-surface-variant">{t("profile.posts.linkedNovel")}</span>
                <span className="line-clamp-2 text-title-sm text-on-surface">{novel.title}</span>
                {reviewCount > 0 && (
                  <span className="mt-1 inline-flex items-center gap-1 text-label-md text-on-surface-variant">
                    <Icon icon={Star} size={14} className="fill-current text-on-surface" />
                    <span className="tabular-nums">{formatScore(novel.totalAverageScore)}</span>
                    <span>({t("readingLists.reviews", { count: reviewCount, formatted: formatNumber(reviewCount) })})</span>
                  </span>
                )}
              </span>
            </Anchor>
            <IconButton icon={BookmarkPlus} label={t("profile.posts.addToList", { title: novel.title })} onClick={addToList} />
          </div>
        )}

        <div className="mt-1 -ms-3 flex items-center gap-1">
          <ActionButton
            icon={Heart}
            count={likes}
            label={t("profile.posts.like", { count: likes, formatted: formatNumber(likes) })}
            pressed={liked}
            filled={liked}
            onClick={toggleLike}
          />
          <ActionButton
            icon={MessageSquare}
            count={comments}
            label={t("profile.posts.comments", { count: comments, formatted: formatNumber(comments) })}
            onClick={onComments ?? (() => open("comments", setCommentsOpen))}
          />
        </div>
      </div>

      {opened.comments && (
        <Suspense fallback={null}>
          <PostCommentPanel
            isOpen={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            postId={postId}
            onCommentCountChange={setComments}
          />
        </Suspense>
      )}
      {opened.share && (
        <Suspense fallback={null}>
          <ShareModal
            isOpen={shareOpen}
            onClose={() => setShareOpen(false)}
            title={shareTitle}
            description={content?.length > 150 ? `${content.substring(0, 150)}…` : content}
            imageUrl={attachedImage || novel?.coverImageUrl}
            shareUrl={shareUrl}
            itemType="post"
          />
        </Suspense>
      )}
      {opened.add && novel && (
        <Suspense fallback={null}>
          <AddNovelToReadingListModal isOpen={addOpen} onClose={() => setAddOpen(false)} novelId={novel.id} novelTitle={novel.title} />
        </Suspense>
      )}
      {opened.delete && (
        <ConfirmDialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={confirmDelete}
          destructive
          loading={deletePost.isPending}
          title={t("profile.posts.deleteTitle")}
          message={t("profile.posts.deleteMessage")}
          confirmLabel={t("profile.posts.deleteConfirm")}
          returnFocusTo={() => (deleted.current ? (focusAfterDelete?.() ?? null) : null)}
        />
      )}
      <AuthRequiredModal isOpen={authOpen} onClose={() => setAuthOpen(false)} action={authAction} />
    </article>
  );
};

export default AboutMePost;
