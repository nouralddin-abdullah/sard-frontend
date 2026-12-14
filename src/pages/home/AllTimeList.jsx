import { useId } from "react";
import { Eye, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import SectionHeader from "../../ui/SectionHeader";
import { formatCompact, formatScore } from "../../ui/format";
import RankedItem from "../../ui/novel/RankedItem";
import Stat from "../../ui/novel/Stat";
import { RankedSkeleton } from "./HomeSkeletons";

/**
 * «الأعلى على الإطلاق» (docs/design/page-inventory.md Phase 1A): the ten most read novels ever as ranked rows, one column
 * on phones and two from lg (1–5, then 6–10: the list reads down each column). Rank by type weight, never by colour.
 */
const AllTimeList = ({ items, loading, error, onRetry }) => {
  const { t } = useTranslation();
  const headingId = useId();
  if (!items?.length && !loading && !error) return null;

  let body;
  if (items?.length) {
    body = (
      <ol aria-labelledby={headingId} className="grid gap-x-8 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5">
        {items.map((novel, index) => {
          const views = Number(novel.totalViews) || 0;
          const score = Number(novel.totalAverageScore) || 0;
          return (
            <li key={novel.id} className="min-w-0">
              <RankedItem
                rank={index + 1}
                href={`/novel/${novel.slug}`}
                title={novel.title}
                coverUrl={novel.coverImageUrl}
                author={novel.author?.displayName}
                stats={
                  <>
                    <Stat
                      icon={Eye}
                      value={formatCompact(views)}
                      label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
                    />
                    {score > 0 && (
                      <Stat
                        icon={Star}
                        value={formatScore(score)}
                        label={t("ui.rating.label", { score: formatScore(score) })}
                      />
                    )}
                  </>
                }
              />
            </li>
          );
        })}
      </ol>
    );
  } else if (loading) {
    body = <RankedSkeleton />;
  } else {
    body = <ErrorRetryPanel error={error} onRetry={onRetry} />;
  }

  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={t("home.allTime")} />
      {body}
    </section>
  );
};

export default AllTimeList;
