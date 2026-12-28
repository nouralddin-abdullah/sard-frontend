import { useEffect, useRef, useState } from "react";
import { Ban, CircleAlert, EyeOff, FileX } from "lucide-react";
import { useTranslation } from "react-i18next";
import AboutMePost from "../../../components/common/AboutMePost";
import PostCommentPanel from "../../../components/common/PostCommentPanel";
import useBlockActions from "../../../components/profile/useBlockActions";
import { useGetPost } from "../../../hooks/post/useGetUserPosts";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { errorMessage } from "../../../ui/error-message";

// A post id is a GUID: anything else is not asked for and reads as gone.
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The page's h1 (the profile's name): where focus goes when the sheet closes on a post she deleted.
const pageHeading = () => document.querySelector("main h1");

/**
 * A shared post, opened by its link /profile/{userName}?post={postId} (docs/design/page-inventory.md Phase 3B: ?post=
 * still opens a post; the app's post page): a sheet with the post (GET /api/posts/{id}, #52) and its discussion under
 * it (PostCommentPanel; the post's comments button puts the cursor in the composer). A post that no longer exists
 * (PostNotFound), one its author blocked her from (PostUnavailable), or an id that isn't one says so instead; a
 * failure has a retry. A post by someone she blocked (authorBlockedByMe, #52) is hidden, as their posts are on their
 * profile, with «إلغاء الحظر» (the app's post page): the API refuses her likes and comments on it anyway. Once
 * unblocked, the post and its discussion show. Closing it takes ?post= off the address (`onClose`); after she deletes
 * the post here, focus goes to the page's h1.
 */
const PostSheet = ({ postId, open, onClose }) => {
  const { t } = useTranslation();
  const valid = GUID.test(postId ?? "");
  // Asked for only while open: a closed sheet (kept for its exit) never asks again for a post deleted meanwhile.
  const query = useGetPost(postId, { enabled: valid && open });
  // The post she deleted here, still shown while the sheet closes (the cache already says it is gone: null).
  const [deleted, setDeleted] = useState(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDeleted(null);
  }
  const closingOnDelete = useRef(false);
  const content = useRef(null);
  const post = deleted ?? query.data;
  const blockedAuthor = Boolean(post?.authorBlockedByMe);
  const block = useBlockActions(post?.user?.id);

  // Set by an unblock: once the post shows, «إلغاء الحظر» is gone with the notice, and focus goes to the post.
  const focusPost = useRef(false);
  useEffect(() => {
    if (!focusPost.current || !post || blockedAuthor) return;
    focusPost.current = false;
    content.current?.querySelector("article")?.focus();
  }, [post, blockedAuthor]);

  const unblock = async () => {
    if (!(await block.apply(false))) return;
    focusPost.current = true;
    const result = await query.refetch();
    if (result.isError) focusPost.current = false;
  };

  const afterDelete = () => {
    setDeleted(post);
    closingOnDelete.current = true;
    onClose();
  };

  let header;
  if (valid && query.isPending) {
    header = (
      <SkeletonRegion className="flex gap-3 py-4">
        <Skeleton variant="avatar" className="size-10 shrink-0" />
        <span className="flex flex-1 flex-col gap-2">
          <Skeleton variant="text" className="w-40 text-title-sm" />
          <Skeleton variant="text" lines={3} className="text-body-md" />
        </span>
      </SkeletonRegion>
    );
  } else if (post && blockedAuthor) {
    header = (
      <EmptyState
        icon={Ban}
        titleAs="h3"
        title={t("profile.block.postsTitle")}
        description={t("profile.block.postsMessage")}
        action={
          <Button variant="tonal" size="compact" loading={block.pending} onClick={unblock}>
            {t("profile.block.unblock")}
          </Button>
        }
      />
    );
  } else if (post) {
    header = (
      <>
        <AboutMePost
          postId={post.id}
          content={post.content}
          author={{
            userId: post.user?.id,
            userName: post.user?.userName,
            displayName: post.user?.displayName,
            profilePhoto: post.user?.profilePhoto,
            badge: post.user?.badge,
            frame: post.user?.frame,
          }}
          createdAt={post.createdAt}
          attachedImage={post.imageUrl}
          attachedNovel={post.novel}
          likesCount={post.likesCount}
          commentsCount={post.commentsCount}
          isLiked={post.isLikedByCurrentUser}
          onComments={() => document.querySelector("dialog[open] form textarea")?.focus()}
          onDeleted={afterDelete}
          focusAfterDelete={pageHeading}
          className="pt-0"
        />
      </>
    );
  } else {
    const code = query.error?.code;
    const gone = !valid || code === "PostNotFound" || (query.error?.status === 404 && code !== "PostUnavailable");
    header =
      code === "PostUnavailable" ? (
        <EmptyState icon={EyeOff} title={t("profile.posts.unavailableTitle")} description={t("profile.posts.unavailableMessage")} />
      ) : gone ? (
        <EmptyState icon={FileX} title={t("profile.posts.goneTitle")} description={t("profile.posts.goneMessage")} />
      ) : (
        <EmptyState
          icon={CircleAlert}
          role="alert"
          title={errorMessage(query.error) ?? t("profile.posts.loadOneFailed")}
          action={
            <Button variant="tonal" size="compact" loading={query.isFetching} onClick={() => query.refetch()}>
              {t("ui.retry")}
            </Button>
          }
        />
      );
  }

  return (
    <PostCommentPanel
      isOpen={open}
      onClose={onClose}
      postId={post?.id ?? postId}
      title={t("profile.posts.title")}
      header={<div ref={content}>{header}</div>}
      showComments={Boolean(post) && !blockedAuthor}
      returnFocusTo={() => {
        if (!closingOnDelete.current) return null;
        closingOnDelete.current = false;
        return pageHeading();
      }}
    />
  );
};

export default PostSheet;
