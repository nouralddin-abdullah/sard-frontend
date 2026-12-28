import "../../locale/discover";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Gift } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { useGetGlobalLeaderboard } from "../../hooks/gift/useGetGlobalLeaderboard";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import SegmentedControl from "../../ui/SegmentedControl";
import SupporterRow from "../../ui/SupporterRow";
import SupporterRowsSkeleton from "../../ui/SupporterRowsSkeleton";
import { getTimeAgo } from "../../utils/date";

const PERIODS = ["AllTime", "Weekly"];
const TOP = 10;

/** One period's ranking: its rows, a skeleton of the same shape, its error with a retry, or why it is empty. */
const Board = ({ period, query, me }) => {
  const { t } = useTranslation();
  const leaders = query.data?.supporters ?? [];
  if (query.isPending) return <SupporterRowsSkeleton rows={TOP} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  if (leaders.length === 0) {
    return (
      <EmptyState
        icon={Gift}
        title={period === "Weekly" ? t("leaderboard.emptyWeekly") : t("leaderboard.empty")}
        description={t("leaderboard.emptyMessage")}
      />
    );
  }
  return (
    <>
      <ol aria-label={t("leaderboard.list", { period: t(`leaderboard.period.${period}`) })}>
        {leaders.map((leader, index) => (
          <SupporterRow
            key={leader.userId ?? leader.userName ?? index}
            rank={Number(leader.rank) || index + 1}
            userName={leader.userName}
            displayName={leader.displayName}
            photo={leader.profilePhoto}
            badge={leader.badge}
            frame={leader.frame}
            points={leader.totalPointsGifted}
            gifts={leader.totalGiftsCount}
            isMe={Boolean(me?.id) && me.id === leader.userId}
          />
        ))}
      </ol>
      {query.data?.lastUpdated && (
        <p className="mt-4 text-body-sm text-on-surface-variant">
          {t("leaderboard.updated", { time: getTimeAgo(query.data.lastUpdated) })}
        </p>
      )}
    </>
  );
};

/**
 * The site-wide leaderboard (docs/design/page-inventory.md Phase 2A; the app's «كبار الداعمين»): the members who gave
 * writers the most points, all time or this week. The period is in-page state, as before (no URL parameter): a
 * SegmentedControl, all time first as the old page showed it. Both lists load at once, so switching is instant. Ranked
 * rows: rank by weight, avatar, name and @handle, points and gifts; her own row is marked.
 *
 * Not indexed: public/_headers sends noindex, follow (docs/seo/indexing-decisions.md), and the page now says the same.
 */
const LeaderboardPage = () => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState("AllTime");
  const allTime = useGetGlobalLeaderboard("AllTime", 1, TOP);
  const weekly = useGetGlobalLeaderboard("Weekly", 1, TOP);
  const { data: me } = useGetLoggedInUser();
  const queries = { AllTime: allTime, Weekly: weekly };

  return (
    <>
      <PageMeta
        title="لوحة المتصدرين | سرد"
        description="أكثر أعضاء سرد دعماً للكتّاب بالهدايا: المتصدرون على مر الزمان وهذا الأسبوع."
        path="/leaderboard"
        robots="noindex, follow"
      />
      <Container width="text" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
        <PageHeader
          title={t("leaderboard.title")}
          description={t("leaderboard.description")}
          actions={
            <SegmentedControl
              label={t("leaderboard.periodLabel")}
              value={period}
              onChange={setPeriod}
              options={PERIODS.map((value) => ({ value, label: t(`leaderboard.period.${value}`) }))}
            />
          }
        />
        <section aria-label={t(`leaderboard.period.${period}`)}>
          <Board period={period} query={queries[period]} me={me} />
        </section>
      </Container>
    </>
  );
};

export default LeaderboardPage;
