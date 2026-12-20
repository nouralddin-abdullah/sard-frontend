import "../../../../locale/comments";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useChapterComments } from "../../../../hooks/comment/useChapterComments";
import { useCreateComment } from "../../../../hooks/comment/useCreateComment";
import { useCreateParagraphComment } from "../../../../hooks/comment/useCreateParagraphComment";
import { useDeleteComment } from "../../../../hooks/comment/useDeleteComment";
import { useLikeComment } from "../../../../hooks/comment/useLikeComment";
import { useParagraphComments } from "../../../../hooks/comment/useParagraphComments";
import { useUnlikeComment } from "../../../../hooks/comment/useUnlikeComment";
import { useGetLoggedInUser } from "../../../../hooks/user/useGetLoggedInUser";
import Button from "../../../../ui/Button";
import ChoiceChips from "../../../../ui/ChoiceChips";
import ConfirmDialog from "../../../../ui/ConfirmDialog";
import EmptyState from "../../../../ui/EmptyState";
import ErrorRetryPanel from "../../../../ui/ErrorRetryPanel";
import LoadMore from "../../../../ui/LoadMore";
import Sheet from "../../../../ui/Sheet";
import Skeleton from "../../../../ui/Skeleton";
import SkeletonRegion from "../../../../ui/SkeletonRegion";
import CommentItem from "../../../../ui/social/CommentItem";
import { formatNumber } from "../../../../ui/format";
import CommentComposer from "../../../../ui/social/CommentComposer";
import CommentReplies from "../../../../ui/social/CommentReplies";

const ReportModal = lazy(() => import("../../../../components/common/ReportModal"));

const SORTS = ["recent", "oldest", "mostliked"];

/**
 * Counts in the reader's copy of the chapter (the markers, the bottom bar, the end card) follow her own comments, by
 * the API's rule (SocialCounters.AdjustForComment): only a top-level comment counts, ±1 when it is posted or deleted
 * (the replies under it never counted, so they go uncounted with it); a paragraph's moves that paragraph's
 * commentsCount and the chapter's totalCommentsCount, a chapter comment the chapter's commentsCount and
 * totalCommentsCount. A reply changes no count.
 */
const useAdjustCounts = (chapterQueryKey) => {
  const queryClient = useQueryClient();
  return (delta, paragraphId) =>
    queryClient.setQueryData(chapterQueryKey, (chapter) => {
      if (!chapter) return chapter;
      const add = (value) => Math.max(0, (Number(value) || 0) + delta);
      return {
        ...chapter,
        totalCommentsCount: add(chapter.totalCommentsCount ?? chapter.commentsCount),
        commentsCount: paragraphId ? chapter.commentsCount : add(chapter.commentsCount),
        paragraphs: paragraphId
          ? (chapter.paragraphs ?? []).map((p) => (p.id === paragraphId ? { ...p, commentsCount: add(p.commentsCount) } : p))
          : chapter.paragraphs,
      };
    });
};

/**
 * The chapter's comments, or one paragraph's (docs/design/web-design-system.md §11.15; the app's comments sheet): a
 * bottom sheet on phones, the end drawer (420) from 1024. The title with the count, the paragraph quoted in the
 * reading font (a picture's caption, never its address), the order (newest, oldest, most liked), the comments with
 * their replies («عرض N ردود»), more as she scrolls, and the composer pinned at the bottom (a reply shows whom it
 * answers; a picture can go with the words). The same requests as before (chapter or paragraph comments, replies,
 * like, unlike, delete, report); a guest is asked to sign in to post or like. A paragraph the author changed since the
 * page loaded closes the sheet and reloads the chapter (`onParagraphGone`); what she typed stays for the next one.
 */
const CommentsPanel = ({ open, onClose, chapterId, chapterQueryKey, novelAuthorId, paragraph, paragraphPreview, onAuthRequired, onParagraphGone }) => {
  const { t } = useTranslation();
  const me = useGetLoggedInUser();
  const member = me.data?.id ? me.data : null;
  const [sort, setSort] = useState("recent");
  const [expanded, setExpanded] = useState({});
  const [replyTo, setReplyTo] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [likingId, setLikingId] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  // The report sheet stays once opened, so it can close with its animation and give focus back.
  const [reportOpened, setReportOpened] = useState(false);
  if (reportTarget && !reportOpened) setReportOpened(true);
  const composer = useRef(null);
  const adjustCounts = useAdjustCounts(chapterQueryKey);

  const paragraphId = paragraph?.id ?? null;
  const chapterQuery = useChapterComments(chapterId, sort, { enabled: open && !paragraphId });
  const paragraphQuery = useParagraphComments(paragraphId, sort, { enabled: open && Boolean(paragraphId) });
  const query = paragraphId ? paragraphQuery : chapterQuery;
  const comments = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = Number(query.data?.pages[0]?.totalItemsCount) || 0;

  const createChapterComment = useCreateComment();
  const createParagraphComment = useCreateParagraphComment();
  const create = paragraphId ? createParagraphComment : createChapterComment;
  const like = useLikeComment();
  const unlike = useUnlikeComment();
  const remove = useDeleteComment();

  // Another thread (the chapter's, another paragraph's): no reply left pointing into the previous one.
  useEffect(() => {
    setReplyTo(null);
  }, [paragraphId]);

  // The thread closed under its own dialogs (Back closes everything over the page): the delete question and the
  // report go with it.
  useEffect(() => {
    if (open) return;
    setDeleting(null);
    setReportTarget(null);
  }, [open]);

  const focusTitle = () => document.querySelector("dialog[open] h2[tabindex='-1']")?.focus();

  const toggleLike = async (comment) => {
    if (!member) {
      onAuthRequired(t("comments.auth.like"));
      return;
    }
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
      onAuthRequired(t("comments.auth.post"));
      return false;
    }
    const parentCommentId = replyTo?.threadId ?? null;
    try {
      await create.mutateAsync({
        ...(paragraphId ? { paragraphId } : { chapterId }),
        content,
        attachedImage: image,
        parentCommentId,
        currentUser: member,
      });
      if (!parentCommentId) adjustCounts(1, paragraphId);
      toast.success(parentCommentId ? t("comments.replyPosted") : t("comments.posted"));
      if (parentCommentId) setExpanded((current) => ({ ...current, [parentCommentId]: true }));
      setReplyTo(null);
      return true;
    } catch (error) {
      if (error.paragraphGone) {
        setReplyTo(null);
        onParagraphGone?.();
      }
      toast.error(error.message || t("comments.postFailed"));
      return false;
    }
  };

  const confirmDelete = () => {
    const target = deleting;
    if (!target) return;
    remove.mutate(target.comment.id, {
      onSuccess: () => {
        if (!target.parent) adjustCounts(-1, paragraphId);
        toast.success(t("comments.deleted"));
        setDeleting(null);
        // The «⋮» that opened this left with the comment: focus goes to the sheet's title, not to <body>.
        requestAnimationFrame(focusTitle);
      },
      onError: (error) => toast.error(error.message || t("comments.deleteFailed")),
    });
  };

  /** The actions of a comment, or of a reply under `parent` (a reply to a reply answers in the same thread). */
  const itemProps = (comment, parent = null) => {
    const own = Boolean(member) && comment.user?.id === member.id;
    return {
      own,
      byAuthor: Boolean(novelAuthorId) && comment.user?.id === novelAuthorId,
      liking: likingId === comment.id,
      onLike: () => toggleLike(comment),
      onReply: () => {
        setReplyTo({ threadId: parent?.id ?? comment.id, name: comment.user?.displayName || comment.user?.userName || "" });
        composer.current?.focus();
      },
      onDelete: own ? () => setDeleting({ comment, parent }) : undefined,
      onReport: own ? undefined : () => (member ? setReportTarget({ type: "Comment", id: comment.id }) : onAuthRequired(t("comments.auth.report"))),
    };
  };

  const title = paragraphId
    ? t("comments.paragraphTitle")
    : total > 0
      ? t("comments.titleCount", { count: total, formatted: formatNumber(total) })
      : t("comments.title");

  let list;
  if (query.isPending) {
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
    list = <ErrorRetryPanel error={query.error} message={t("comments.loadFailed")} onRetry={() => query.refetch()} retrying={query.isFetching} className="my-4" />;
  } else if (comments.length === 0) {
    list = (
      <EmptyState
        icon={MessageSquare}
        title={t("comments.empty")}
        description={paragraphId ? t("comments.emptyParagraph") : t("comments.emptyChapter")}
      />
    );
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
          error={query.error}
          onLoadMore={() => query.fetchNextPage()}
          pagesLoaded={query.data?.pages.length ?? 1}
          loadedCount={comments.length}
          className="mt-2"
        />
      </>
    );
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        drawer="end"
        size="lg"
        title={title}
        closeOnBackdrop
        footer={
          <CommentComposer
            ref={composer}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            sending={create.isPending}
            onSend={send}
          />
        }
      >
        {paragraphId && paragraphPreview && (
          <blockquote className="mb-3 border-s-3 border-outline ps-3 font-reading text-body-lg text-on-surface-variant">
            <p className="line-clamp-3">{paragraphPreview}</p>
          </blockquote>
        )}
        <ChoiceChips
          label={t("comments.sort")}
          value={sort}
          onChange={setSort}
          layout="scroll"
          options={SORTS.map((value) => ({ value, label: t(`comments.sorts.${value}`) }))}
        />
        <div className="mt-2">{list}</div>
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
      {reportOpened && (
        <Suspense fallback={null}>
          <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
        </Suspense>
      )}
    </>
  );
};

export default CommentsPanel;
