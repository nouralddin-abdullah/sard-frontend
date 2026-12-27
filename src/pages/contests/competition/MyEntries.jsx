import { useId } from "react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import { formatDate, formatNumber } from "../../../ui/format";
import NovelCover from "../../../ui/novel/NovelCover";
import { COVER_SIZES } from "../../../ui/novel/cover-sizes";

/** One figure of her entry: its label over the value (label-md variant, then title-sm). */
const Figure = ({ label, value }) => (
  <div className="flex flex-col">
    <dt className="text-label-md text-on-surface-variant">{label}</dt>
    <dd className="text-title-sm text-on-surface tabular-nums">{value}</dd>
  </div>
);

/**
 * «مشاركاتي في هذه المسابقة», for a member with novels in it (GET /api/competition/my-participations): each novel as a
 * card that opens the novel (its cover, title and the day she joined), with its rank, points and the views counted
 * since it joined. Rank is shown by weight, never a medal colour.
 */
const MyEntries = ({ entries }) => {
  const { t } = useTranslation();
  const id = useId();
  if (!entries?.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("contest.mine.title")}
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        {entries.map((entry) => {
          const rank = Number(entry.currentRank) || 0;
          return (
            <li
              key={entry.novelId}
              className="relative flex min-w-0 flex-col gap-4 rounded-card bg-surface-container p-4 state-layer sm:flex-row sm:items-center lg:p-5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <NovelCover src={entry.novelCoverImageUrl} title={entry.novelTitle} alt="" sizes={COVER_SIZES.ranked} className="w-12 shrink-0" />
                <div className="flex min-w-0 flex-col">
                  <Anchor
                    href={`/novel/${encodeURIComponent(entry.novelSlug)}`}
                    className="line-clamp-2 text-title-sm text-on-surface after:absolute after:inset-0 after:rounded-card"
                  >
                    {entry.novelTitle}
                  </Anchor>
                  <span className="text-body-sm text-on-surface-variant">
                    {t("contest.mine.joinedOn", { date: formatDate(entry.joinedAt) })}
                  </span>
                </div>
              </div>
              <dl className="flex shrink-0 gap-6">
                <Figure label={t("contest.mine.rank")} value={rank > 0 ? formatNumber(rank) : t("contest.mine.noRank")} />
                <Figure label={t("contest.mine.points")} value={formatNumber(entry.totalPoints || 0)} />
                <Figure label={t("contest.mine.views")} value={formatNumber(entry.competitionViews || 0)} />
              </dl>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-body-sm text-on-surface-variant">{t("contest.mine.viewsNote")}</p>
    </section>
  );
};

export default MyEntries;
