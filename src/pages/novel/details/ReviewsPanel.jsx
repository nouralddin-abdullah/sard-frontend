import { useEffect, useRef, useState } from "react";
import { MessageSquareText, SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetReviews } from "../../../hooks/novel/useGetReviews";
import { useLikeReview } from "../../../hooks/novel/useLikeReview";
import { useUnlikeReview } from "../../../hooks/novel/useUnlikeReview";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import SegmentedControl from "../../../ui/SegmentedControl";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import StarRating from "../../../ui/StarRating";
import { formatNumber, formatScore } from "../../../ui/format";
import ReviewItem from "./ReviewItem";

const PAGE_SIZE = 10;

// The four criteria the API averages (docs: sard-app api-contract §2.10; the review form asks the same four).
const CRITERIA = [
  { key: "writing", average: "averageWritingQualityScore" },
  { key: "stability", average: "averageUpdatingStabilityScore" },
  { key: "characters", average: "averageCharacterDevelopmentScore" },
  { key: "world", average: "averageWorldBuildingScore" },
];

/** The novel's score at a glance: the average with its stars and how many reviews, then each criterion's stars. */
const RatingsSummary = ({ novel }) => {
  const { t } = useTranslation();
  const reviews = Number(novel.reviewCount) || 0;
  return (
    <div className="grid gap-4 rounded-card bg-surface-container p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 lg:p-5">
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-headline-lg text-on-surface tabular-nums">{formatScore(novel.totalAverageScore)}</span>
        <StarRating value={novel.totalAverageScore} showScore={false} />
        <span className="text-body-sm text-on-surface-variant">
          {t("novel.reviews.basedOn", { count: reviews, formatted: formatNumber(reviews) })}
        </span>
      </div>
      <dl className="flex flex-col gap-2">
        {CRITERIA.map((criterion) => (
          <div key={criterion.key} className="flex items-center justify-between gap-4">
            <dt className="text-body-md text-on-surface">{t(`novel.reviews.criteria.${criterion.key}`)}</dt>
            <dd>
              <StarRating value={novel[criterion.average]} size={14} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

/**
 * «المراجعات»: the novel's ratings at a glance, «اكتب مراجعة» (not for the author, nor once she has reviewed it), her
 * own review first, then everyone's, most liked or newest first, ten at a time with «السابق» / «التالي» (page state in
 * the page, no URL). Likes go through useLikeReview / useUnlikeReview (optimistic); a guest's like asks her to sign in.
 * `deleted` counts her deletions: once her review has left the list (and with it the «⋮» that had focus), focus moves
 * to «اكتب مراجعة», or to the tab panel without it, instead of dropping to <body>.
 */
const ReviewsPanel = ({ novel, member, isAuthor, onWrite, onAuthRequired, onDelete, onReport, deleted = 0 }) => {
  const { t } = useTranslation();
  const root = useRef(null);
  const writeButton = useRef(null);
  const focusedFor = useRef(deleted);
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState("likes");
  const reviews = useGetReviews(novel.id, PAGE_SIZE, page, sorting, true);
  const { mutate: like } = useLikeReview();
  const { mutate: unlike } = useUnlikeReview();
  const data = reviews.data;
  const mine = data?.currentUserReview ?? null;
  const others = (data?.reviews ?? []).filter((review) => review.id !== mine?.id);
  const totalPages = Number(data?.totalPages) || 0;

  useEffect(() => {
    if (deleted === focusedFor.current || mine) return;
    focusedFor.current = deleted;
    // After this commit's effects, so the confirmation has closed (a modal dialog leaves the page inert).
    queueMicrotask(() => (writeButton.current ?? root.current?.closest('[role="tabpanel"]'))?.focus());
  }, [deleted, mine]);

  const toggleLike = (review) => {
    if (!member) {
      onAuthRequired(t("novel.auth.like"));
      return;
    }
    const variables = { novelId: novel.id, reviewId: review.id };
    if (review.isLikedByCurrentUser) unlike(variables);
    else like(variables);
  };

  let list;
  if (reviews.isPending) {
    list = (
      <SkeletonRegion className="flex flex-col">
        {[0, 1, 2].map((row) => (
          <span key={row} className="flex gap-3 py-4">
            <Skeleton variant="avatar" className="size-10 shrink-0" />
            <span className="flex flex-1 flex-col gap-1">
              <Skeleton variant="text" className="w-1/3 text-title-sm" />
              <Skeleton variant="text" lines={2} className="text-body-lg" />
            </span>
          </span>
        ))}
      </SkeletonRegion>
    );
  } else if (reviews.error) {
    list = <ErrorRetryPanel error={reviews.error} message={t("novel.reviews.loadFailed")} onRetry={() => reviews.refetch()} retrying={reviews.isFetching} />;
  } else if (!mine && others.length === 0) {
    list = (
      <EmptyState
        icon={MessageSquareText}
        title={t("novel.reviews.empty")}
        description={isAuthor ? undefined : t("novel.reviews.emptyHint")}
      />
    );
  } else {
    list = (
      <div className="divide-y divide-outline-variant">
        {mine && (
          <ReviewItem review={mine} reviewer={member} own canLike={false} onDelete={onDelete} />
        )}
        {others.map((review) => (
          <ReviewItem
            key={review.id}
            review={review}
            reviewer={review.reviewer}
            liked={Boolean(review.isLikedByCurrentUser)}
            canLike={!member || member.id !== review.reviewer?.id}
            onLike={() => toggleLike(review)}
            onReport={() => onReport({ type: "Review", id: review.id })}
          />
        ))}
      </div>
    );
  }

  return (
    <div ref={root} className="flex flex-col gap-4 pt-4">
      <RatingsSummary novel={novel} />
      {!isAuthor && !mine && !reviews.isPending && (
        <Button ref={writeButton} variant="tonal" icon={SquarePen} onClick={onWrite} className="self-start">
          {t("novel.reviews.write")}
        </Button>
      )}
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h3 className="text-title-sm text-on-surface">{t("novel.reviews.all")}</h3>
        <SegmentedControl
          label={t("novel.reviews.sort")}
          value={sorting}
          onChange={(value) => {
            setSorting(value);
            setPage(1);
          }}
          options={[
            { value: "likes", label: t("novel.reviews.mostLiked") },
            { value: "newest", label: t("novel.reviews.newest") },
          ]}
        />
      </div>
      {list}
      {totalPages > 1 && !reviews.error && (
        <nav aria-label={t("novel.reviews.pages")} className="flex items-center justify-between gap-3">
          <Button variant="tonal" size="compact" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
            {t("ui.previous")}
          </Button>
          <span className="text-body-sm text-on-surface-variant">
            {t("ui.pagination.pageOf", { page: formatNumber(page), total: formatNumber(totalPages) })}
          </span>
          <Button
            variant="tonal"
            size="compact"
            disabled={page >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            {t("ui.next")}
          </Button>
        </nav>
      )}
    </div>
  );
};

export default ReviewsPanel;
