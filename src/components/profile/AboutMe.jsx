import { Suspense, lazy, useEffect, useId, useRef, useState } from "react";
import { Ban, MessageSquareText, SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetUserPosts } from "../../hooks/post/useGetUserPosts";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Icon from "../../ui/Icon";
import LoadMore from "../../ui/LoadMore";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import AboutMePost from "../common/AboutMePost";

// The composer loads when she first opens it.
const CreatePostModal = lazy(() => import("./CreatePostModal"));

const PAGE_SIZE = 10;

/** The feed's shape while it loads: avatar, name line and a few lines of text. */
const PostsSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-6 py-4">
    {[0, 1, 2].map((row) => (
      <span key={row} className="flex gap-3">
        <Skeleton variant="avatar" className="size-10 shrink-0" />
        <span className="flex flex-1 flex-col gap-2">
          <Skeleton variant="text" className="w-40 text-title-sm" />
          <Skeleton variant="text" lines={3} className="text-body-md" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * At the top of her own posts, as the app's NewPostPrompt (and Threads' and Facebook's profiles): her avatar beside a
 * field that says «اكتب منشورك…»; it opens the composer.
 */
const NewPostPrompt = ({ user, name, onOpen }) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 py-4">
      <Avatar src={user?.profilePhoto} name={name} size={40} decorative frame={user?.frame} />
      <button
        type="button"
        data-new-post=""
        onClick={onOpen}
        aria-haspopup="dialog"
        className="relative flex min-h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-input bg-surface-container-high ps-4 pe-3 text-start text-body-md text-on-surface-variant state-layer"
      >
        <span className="truncate">{t("profile.posts.composerHint")}</span>
        <Icon icon={SquarePen} size={20} />
      </button>
    </div>
  );
};

/**
 * The profile's posts tab, ?tab=about-me (docs/design/page-inventory.md Phase 3B; the app's posts tab): on her own
 * profile the prompt that opens the composer (CreatePostModal, a sheet), then the member's posts, newest first, 10 at a
 * time with «عرض المزيد» (AboutMePost; their comments open in PostCommentPanel). A skeleton while they load, the error
 * with a retry (never an empty feed for a failure), an empty state, and, on the profile of someone she blocked, why
 * their posts are hidden with «إلغاء الحظر» (the API lists none of theirs for her, #52). The bio and the counts moved
 * to the profile's header. Props: the old ones, plus `name`, `blocked` and `onUnblock`.
 */
const AboutMe = ({ userData, isOwnProfile = false, name, blocked = false, onUnblock, unblocking = false }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const section = useRef(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerOpened, setComposerOpened] = useState(false);
  const query = useGetUserPosts(userData?.id, PAGE_SIZE, { enabled: !blocked });
  const posts = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const shownName = name || userData?.displayName || userData?.userName || "";

  const openComposer = () => {
    setComposerOpened(true);
    setComposerOpen(true);
  };

  // After she deletes a post, focus goes to the next post (or the one before, or «اكتب منشورك…» when it was the last),
  // not to <body> with the post's «⋮»: when the confirm closes (focusAfterDelete), and again once the post has left the
  // list, in case the list was refreshed first and took the confirm away with the post before it could close.
  const deletedPost = useRef(null);
  const placeAfter = (postId) => {
    const index = posts.findIndex((post) => post.id === postId);
    return posts[index + 1]?.id ?? posts[index - 1]?.id ?? null;
  };
  const cardOrPrompt = (postId) =>
    (postId && section.current?.querySelector(`article[data-post="${postId}"]`)) || section.current?.querySelector("[data-new-post]") || null;
  const focusAfterDelete = (postId) => () => cardOrPrompt(placeAfter(postId));
  const data = query.data;
  useEffect(() => {
    const gone = deletedPost.current;
    if (!gone || (data?.pages ?? []).some((page) => (page.items ?? []).some((post) => post.id === gone.id))) return;
    deletedPost.current = null;
    cardOrPrompt(gone.next)?.focus();
  }, [data]);

  let body;
  if (blocked) {
    body = (
      <EmptyState
        icon={Ban}
        title={t("profile.block.postsTitle")}
        description={t("profile.block.postsMessage")}
        action={
          <Button variant="tonal" size="compact" loading={unblocking} onClick={onUnblock}>
            {t("profile.block.unblock")}
          </Button>
        }
      />
    );
  } else if (query.isPending) {
    body = <PostsSkeleton />;
  } else if (query.isError && posts.length === 0) {
    body = (
      <ErrorState
        error={query.error}
        message={t("profile.posts.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else if (posts.length === 0) {
    body = (
      <EmptyState
        icon={MessageSquareText}
        title={t("profile.posts.emptyTitle")}
        description={isOwnProfile ? t("profile.posts.emptyOwn") : t("profile.posts.emptyOther")}
      />
    );
  } else {
    body = (
      <>
        <ul aria-labelledby={headingId} className="flex flex-col">
          {posts.map((post, index) => (
            <li key={post.id}>
              {index > 0 && <span aria-hidden="true" className="ms-13 block h-px bg-outline-variant" />}
              <AboutMePost
                postId={post.id}
                content={post.content}
                author={{
                  userId: post.user?.id || userData?.id,
                  userName: post.user?.userName || userData?.userName,
                  displayName: post.user?.displayName || userData?.displayName,
                  profilePhoto: post.user?.profilePhoto || userData?.profilePhoto,
                  badge: post.user?.badge,
                  frame: post.user?.frame,
                }}
                createdAt={post.createdAt}
                attachedImage={post.imageUrl}
                attachedNovel={post.novel}
                likesCount={post.likesCount}
                commentsCount={post.commentsCount}
                isLiked={post.isLikedByCurrentUser}
                focusAfterDelete={focusAfterDelete(post.id)}
                onDeleted={() => {
                  deletedPost.current = { id: post.id, next: placeAfter(post.id) };
                }}
              />
            </li>
          ))}
        </ul>
        <LoadMore
          className="mt-4"
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={posts.length}
        />
      </>
    );
  }

  return (
    <section ref={section} aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {t("profile.posts.heading", { name: shownName })}
      </h2>
      {isOwnProfile && (
        <>
          <NewPostPrompt user={userData} name={shownName} onOpen={openComposer} />
          <span aria-hidden="true" className="ms-13 block h-px bg-outline-variant" />
        </>
      )}
      {body}
      {isOwnProfile && composerOpened && (
        <Suspense fallback={null}>
          <CreatePostModal isOpen={composerOpen} onClose={() => setComposerOpen(false)} />
        </Suspense>
      )}
    </section>
  );
};

export default AboutMe;
