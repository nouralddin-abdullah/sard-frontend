import { useTranslation } from "react-i18next";
import { useCommentReplies } from "../../../../hooks/comment/useCommentReplies";
import Button from "../../../../ui/Button";
import ErrorRetryPanel from "../../../../ui/ErrorRetryPanel";
import Skeleton from "../../../../ui/Skeleton";
import SkeletonRegion from "../../../../ui/SkeletonRegion";
import CommentItem from "../../../../ui/social/CommentItem";

/**
 * A comment's replies, one level under it and indented by 48 with no thread lines (§11.15), oldest first (the API's
 * GET /api/comment/chapter/comments/{id}, as before): «عرض المزيد من الردود» for the next page, and every reply a
 * CommentItem with the same actions as a comment («رد» answers in the same thread).
 */
const CommentReplies = ({ parent, itemProps }) => {
  const { t } = useTranslation();
  const query = useCommentReplies(parent.id, "oldest");
  const replies = query.data?.pages.flatMap((page) => page.items) ?? [];

  if (query.isPending) {
    return (
      <SkeletonRegion className="ms-12 flex flex-col gap-3 py-2">
        {[0, 1].map((row) => (
          <span key={row} className="flex gap-3">
            <Skeleton variant="avatar" className="size-8" />
            <Skeleton variant="text" lines={2} className="flex-1 text-body-md" />
          </span>
        ))}
      </SkeletonRegion>
    );
  }
  if (query.error && replies.length === 0) {
    return (
      <ErrorRetryPanel
        error={query.error}
        message={t("comments.repliesFailed")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
        className="ms-12 my-2"
      />
    );
  }
  return (
    <div className="ms-12">
      <ul aria-label={t("comments.repliesTo", { name: parent.user?.displayName ?? "" })}>
        {replies.map((reply) => (
          <li key={reply.id}>
            <CommentItem comment={reply} reply {...itemProps(reply, parent)} />
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="text"
          size="compact"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
          className="-ms-3"
        >
          {t("comments.moreReplies")}
        </Button>
      )}
    </div>
  );
};

export default CommentReplies;
