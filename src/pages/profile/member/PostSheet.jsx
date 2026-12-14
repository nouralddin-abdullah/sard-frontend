import { CircleAlert, EyeOff, FileX } from "lucide-react";
import { useTranslation } from "react-i18next";
import AboutMePost from "../../../components/common/AboutMePost";
import PostCommentPanel from "../../../components/common/PostCommentPanel";
import { useGetPost } from "../../../hooks/post/useGetUserPosts";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { errorMessage } from "../../../ui/error-message";

// A post id is a GUID: anything else is not asked for and reads as gone.
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A shared post, opened by its link /profile/{userName}?post={postId} (docs/design/page-inventory.md Phase 3B: ?post=
 * still opens a post; the app's post page): a sheet with the post (GET /api/posts/{id}, #52) and its discussion under
 * it (PostCommentPanel; the post's comments button puts the cursor in the composer). A post that no longer exists
 * (PostNotFound), one its author blocked her from (PostUnavailable), or an id that isn't one says so instead; a
 * failure has a retry. Closing it takes ?post= off the address (`onClose`).
 */
const PostSheet = ({ postId, open, onClose }) => {
  const { t } = useTranslation();
  const valid = GUID.test(postId ?? "");
  const query = useGetPost(postId, { enabled: valid });
  const post = query.data;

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
          }}
          createdAt={post.createdAt}
          attachedImage={post.imageUrl}
          attachedNovel={post.novel}
          likesCount={post.likesCount}
          commentsCount={post.commentsCount}
          isLiked={post.isLikedByCurrentUser}
          onComments={() => document.querySelector("dialog[open] form textarea")?.focus()}
          onDeleted={onClose}
          className="pt-0"
        />
        {post.authorBlockedByMe && <p className="pb-2 text-body-sm text-on-surface-variant">{t("profile.posts.authorBlocked")}</p>}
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
      header={header}
      showComments={Boolean(post)}
    />
  );
};

export default PostSheet;
