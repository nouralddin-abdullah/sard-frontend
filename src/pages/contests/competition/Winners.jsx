import { useId } from "react";
import { Award } from "lucide-react";
import { useTranslation } from "react-i18next";
import Stat from "../../../ui/novel/Stat";
import RankedItem from "../../../ui/novel/RankedItem";
import EntryStats from "./EntryStats";
import { formatPrize, winnersOf } from "./competition-state";

/**
 * «الفائزون», once the competition has ended and been finalized (the API's `winners`): ranked rows by place (rank by
 * weight, never medal colours), each a link to the novel, with the prize won and the final points and views.
 */
const Winners = ({ competition }) => {
  const { t } = useTranslation();
  const id = useId();
  const winners = winnersOf(competition);
  if (!winners.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("contest.winners.title")}
      </h2>
      <ol aria-label={t("contest.winners.list")} className="grid gap-x-8 md:grid-cols-3">
        {winners.map((winner, index) => (
          <li key={winner.novelId ?? index}>
            <RankedItem
              rank={Number(winner.rank) || index + 1}
              href={`/novel/${encodeURIComponent(winner.novelSlug)}`}
              title={winner.novelTitle}
              coverUrl={winner.novelCoverImageUrl}
              author={winner.author?.displayName || winner.author?.userName}
              stats={
                <>
                  {Number(winner.prizeWon) > 0 && (
                    <Stat
                      icon={Award}
                      value={formatPrize(winner.prizeWon)}
                      label={t("contest.winners.prize", { amount: formatPrize(winner.prizeWon) })}
                    />
                  )}
                  <EntryStats points={winner.finalPoints} views={winner.finalViews} />
                </>
              }
            />
          </li>
        ))}
      </ol>
    </section>
  );
};

export default Winners;
