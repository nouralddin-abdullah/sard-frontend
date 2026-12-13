import { useTranslation } from "react-i18next";
import { CompetitionStatus, useGetActiveCompetitions } from "../../hooks/competition/useGetCompetitions";

const competitionPath = (competition) => `/contests/${competition.slug || competition.id}`;

/**
 * What the المسابقات menu lists (docs/design/web-design-system.md §11.1): the running and upcoming competitions, then the
 * three latest finished ones (the old header listed them too, and today the only competition is a finished one), then
 * the three rules pages. Each competition carries a neutral status word, never a prize badge. The list comes from the
 * same cached query the old header used (an hour), so the header, the account sheet and the footer share one request.
 */
export const useCompetitionLinks = () => {
  const { t } = useTranslation();
  const { activeCompetitions, completedCompetitions, isLoading, isError, refetch } = useGetActiveCompetitions();

  const status = (competition) => {
    if (competition.status === CompetitionStatus.Upcoming) return t("ui.shell.contests.upcoming");
    if (competition.status === CompetitionStatus.Completed) return t("ui.shell.contests.completed");
    return t("ui.shell.contests.running");
  };
  const competitions = [...activeCompetitions, ...completedCompetitions.slice(0, 3)].map((competition) => ({
    key: competition.id,
    href: competitionPath(competition),
    name: competition.name,
    status: status(competition),
  }));

  const rules = [
    { key: "judging", href: "/contests/judging-criteria", name: t("ui.shell.contests.judgingCriteria") },
    { key: "winning", href: "/contests/winning-rules", name: t("ui.shell.contests.winningRules") },
    { key: "notes", href: "/contests/important-notes", name: t("ui.shell.contests.importantNotes") },
  ];

  return { competitions, rules, isLoading, isError, refetch };
};
