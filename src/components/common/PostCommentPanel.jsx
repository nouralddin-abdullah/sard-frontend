import "../../locale/comments";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useCreatePostComment } from "../../hooks/comment/useCreatePostComment";
import { useDeleteComment } from "../../hooks/comment/useDeleteComment";
import { useLikeComment } from "../../hooks/comment/useLikeComment";
import { usePostComments } from "../../hooks/comment/usePostComments";
import { useUnlikeComment } from "../../hooks/comment/useUnlikeComment";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import ChoiceChips from "../../ui/ChoiceChips";
import ConfirmDialog from "../../ui/ConfirmDialog";
import EmptyState from "../../ui/EmptyState";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import LoadMore from "../../ui/LoadMore";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import CommentComposer from "../../ui/social/CommentComposer";
import CommentItem from "../../ui/social/CommentItem";
import CommentReplies from "../../ui/social/CommentReplies";
import { formatNumber } from "../../ui/format";
import AuthRequiredModal from "./AuthRequiredModal";

const ReportModal = lazy(() => import("./ReportModal"));

const SORTS = ["recent", "oldest", "mostliked"];

/**
 * A profile post's comments (docs/design/page-inventory.md Phase 3B: PostCommentPanel using CommentItem), as the
 * reader's comments sheet: a bottom sheet on phones and a dialog from 768, with the order (newest, oldest, most liked),
 * the comments with their replies («عرض N ردود»), more as she scrolls, and the composer pinned at the bottom (a reply
 * says whom it answers; a picture can go with the words). The same requests as before (GET and POST
 * /api/comment/post/{postId}, the replies, like, unlike, delete, report); a guest is asked to sign in to comment, like
 * or report. A refusal (a block, #52) is said with the API's Arabic message.
 *
 * `header` is shown above the comments, with `title` for the sheet (the post's own sheet, opened by ?post=: the post,
 * then its discussion); without them the title counts the comments. `showComments` false shows the header alone (the
 * post is loading, can't be shown, or is by someone she blocked). `returnFocusTo` is the Sheet's (where focus goes on
 * close when what opened it is gone: the post's own sheet after she deletes the post).
 */
const PostCommentPanel = ({
  isOpen,
  onClose,
  postId,
  onCommentCountChange,
  title,
  header,
  showComments = true,
  returnFocusTo,
}) => {
  const { t } = useTranslation();
  const { data: me } = useGetLoggedInUser();
  const member = me?.id ? me : null;
  const [sort, setSort] = useState("recent");
  const [expanded, setExpanded] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [likingId, setLikingId] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportOpened, setReportOpened] = useState(false);
  if (reportTarget && !reportOpened) setReportOpened(true);
  const [authAction, setAuthAction] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const composer = useRef(null);

  const query = usePostComments(postId, sort, { enabled: Boolean(isOpen) && showComments });
  const comments = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const total = Number(query.data?.pages[0]?.totalItemsCount) || 0;
  const create = useCreatePostComment();
  const like = useLikeComment();
  const unlike = useUnlikeComment();
  const remove = useDeleteComment();

  // The post's own count follows its comments (the old panel's onCommentCountChange).
  const firstTotal = query.data?.pages?.[0]?.totalItemsCount;
  useEffect(() => {
    if (firstTotal !== undefined) onCommentCountChange?.(Number(firstTotal) || 0);
  }, [firstTotal, onCommentCountChange]);

  // Closed: the delete question and the report go with it.
  useEffect(() => {
    if (isOpen) return;
    setDeleting(null);
    setReportTarget(null);
  }, [isOpen]);

  const askToSignIn = (action) => {
    setAuthAction(action);
    setAuthOpen(true);
  };

  const toggleLike = async (comment) => {
    if (!member) return askToSignIn(t("comments.auth.like"));
    setLikingId(comment.id);
    try {
      if (comment.isLikedByCurrentUser) await unlike.mutateAsync(comment.id);
      else await like.mutateAsync(comment.id);
    } catch (error) {
      toast.error(error.message || t("comments.likeFailed"));
    } finally {
      setLikingId(null);
    }
  };

  const send = async ({ content, image }) => {
    if (!member) {
      askToSignIn(t("comments.auth.post"));
      return false;
    }
    const parentCommentId = replyTo?.threadId ?? null;
    try {
      await create.mutateAsync({ postId, content, attachedImage: image, parentCommentId, currentUser: member });
      toast.success(parentCommentId ? t("comments.replyPosted") : t("comments.posted"));
      if (parentCommentId) setExpanded((current) => ({ ...current, [parentCommentId]: true }));
      setReplyTo(null);
      return true;
    } catch (error) {
      toast.error(error.message || t("comments.postFailed"));
      return false;
    }
  };

  const confirmDelete = () => {
    const target = deleting;
    if (!target) return;
    remove.mutate(target.comment.id, {
      onSuccess: () => {
        toast.success(t("comments.deleted"));
        setDeleting(null);
        // The «⋮» that opened this left with the comment: focus goes to the sheet's title, not to <body>.
        requestAnimationFrame(() => document.querySelector("dialog[open] h2[tabindex='-1']")?.focus());
      },
      onError: (error) => toast.error(error.message || t("comments.deleteFailed")),
    });
  };

  /** The actions of a comment, or of a reply under `parent` (a reply to a reply answers in the same thread). */
  const itemProps = (comment, parent = null) => {
    const own = Boolean(member) && comment.user?.id === member.id;
    return {
      own,
      liking: likingId === comment.id,
      onLike: () => toggleLike(comment),
      onReply: () => {
        setReplyTo({ threadId: parent?.id ?? comment.id, name: comment.user?.displayName || comment.user?.userName || "" });
        composer.current?.focus();
      },
      onDelete: own ? () => setDeleting({ comment, parent }) : undefined,
      onReport: own
        ? undefined
        : () => (member ? setReportTarget({ type: "Comment", id: comment.id }) : askToSignIn(t("comments.auth.report"))),
    };
  };

  let list = null;
  if (!showComments) list = null;
  else if (query.isPending) {
    list = (
      <SkeletonRegion className="flex flex-col gap-4 py-3">
        {[0, 1, 2].map((row) => (
          <span key={row} className="flex gap-3">
            <Skeleton variant="avatar" className="size-10" />
            <Skeleton variant="text" lines={3} className="flex-1 text-body-md" />
          </span>
        ))}
      </SkeletonRegion>
    );
  } else if (query.error && comments.length === 0) {
    list = (
      <ErrorRetryPanel
        error={query.error}
        message={t("comments.loadFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
        className="my-4"
      />
    );
  } else if (comments.length === 0) {
    list = <EmptyState icon={MessageSquare} title={t("comments.empty")} description={t("comments.emptyChapter")} />;
  } else {
    list = (
      <>
        <ul className="divide-y divide-outline-variant">
          {comments.map((comment) => {
            const replies = Number(comment.totalRepliesCount) || 0;
            const shown = Boolean(expanded[comment.id]);
            return (
              <li key={comment.id} className="pb-1">
                <CommentItem comment={comment} {...itemProps(comment)} />
                {replies > 0 && !shown && (
                  <Button
                    variant="text"
                    size="compact"
                    onClick={() => setExpanded((current) => ({ ...current, [comment.id]: true }))}
                    className="ms-12 -mt-1 mb-1"
                  >
                    {t("comments.showReplies", { count: replies, formatted: formatNumber(replies) })}
                  </Button>
                )}
                {shown && (
                  <>
                    <CommentReplies parent={comment} itemProps={itemProps} />
                    <Button
                      variant="text"
                      size="compact"
                      onClick={() => setExpanded((current) => ({ ...current, [comment.id]: false }))}
                      className="ms-12 mb-1"
                    >
                      {t("comments.hideReplies")}
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <LoadMore
          hasMore={Boolean(query.hasNextPage)}
          loading={query.isFetchingNextPage}
          error={query.isFetchNextPageError ? query.error : null}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={comments.length}
          className="mt-2"
        />
      </>
    );
  }

  const sheetTitle =
    title ?? (total > 0 ? t("comments.titleCount", { count: total, formatted: formatNumber(total) }) : t("comments.title"));

  return (
    <>
      <Sheet
        open={Boolean(isOpen)}
        onClose={onClose}
        size="lg"
        title={sheetTitle}
        returnFocusTo={returnFocusTo}
        // Room over the post for a frame round its author's picture, which the scroller would cut.
        bodyClassName="-mt-1 pt-1"
        footer={
          showComments && (
            <CommentComposer
              ref={composer}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              sending={create.isPending}
              onSend={send}
            />
          )
        }
      >
        {header}
        {showComments && (
          <>
            {header && (
              <h3 className="mt-2 border-t border-outline-variant pt-4 text-title-md text-on-surface">
                {total > 0 ? t("comments.titleCount", { count: total, formatted: formatNumber(total) }) : t("comments.title")}
              </h3>
            )}
            <ChoiceChips
              label={t("comments.sort")}
              value={sort}
              onChange={setSort}
              layout="scroll"
              options={SORTS.map((value) => ({ value, label: t(`comments.sorts.${value}`) }))}
              className={header ? "mt-3" : undefined}
            />
            <div className="mt-2">{list}</div>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        destructive
        loading={remove.isPending}
        title={deleting?.parent ? t("comments.deleteReplyTitle") : t("comments.deleteTitle")}
        message={
          !deleting?.parent && Number(deleting?.comment.totalRepliesCount) > 0
            ? t("comments.deleteWithReplies")
            : t("comments.deleteMessage")
        }
        confirmLabel={t("comments.delete")}
      />
      <AuthRequiredModal isOpen={authOpen} onClose={() => setAuthOpen(false)} action={authAction} />
      {reportOpened && (
        <Suspense fallback={null}>
          <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
        </Suspense>
      )}
    </>
  );
};

export default PostCommentPanel;
