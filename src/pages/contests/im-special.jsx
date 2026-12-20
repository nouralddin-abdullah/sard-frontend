import "../../locale/info";
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { Trophy } from "lucide-react";
import Cookies from "js-cookie";
import AuthRequiredModal from "../../components/common/AuthRequiredModal";
import JoinCompetitionModal from "../../components/common/JoinCompetitionModal";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetCompetition } from "../../hooks/competition/useGetCompetition";
import { useGetMyParticipations } from "../../hooks/competition/useGetMyParticipations";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import { clip } from "../../utils/seo";
import CompetitionDetails from "./competition/CompetitionDetails";
import CompetitionEntries from "./competition/CompetitionEntries";
import CompetitionHero from "./competition/CompetitionHero";
import CompetitionSkeleton from "./competition/CompetitionSkeleton";
import CompetitionThemes from "./competition/CompetitionThemes";
import MyEntries from "./competition/MyEntries";
import Winners from "./competition/Winners";
import { canJoinNow, myEntriesIn } from "./competition/competition-state";
import { COMPETITION_SLUG, TAGLINE, THEMES, THEMES_NOTE } from "./competition/im-special-content";

const PATH = "/contests/im-special";
/** The page's h1 before the competition arrives (loading, or it failed): read by screen readers only. */
const FALLBACK_TITLE = "مسابقة أنا مميز";

/**
 * The page's tags, as before the redesign (the name from the API, «أنا مميز» until it arrives), and `noindex, follow`
 * as public/_headers says for /contests* (docs/seo/indexing-decisions.md), so the page and the header agree.
 */
const CompetitionMeta = ({ competition }) => (
  <PageMeta
    title={`مسابقة ${competition?.name || "أنا مميز"} | سرد`}
    description={clip(competition?.description) || "مسابقة الكتابة «أنا مميز» على سرد: الشروط والجوائز والروايات المشاركة."}
    path={PATH}
    robots="noindex, follow"
  />
);

/**
 * «أنا مميز» (/contests/im-special; docs/design/page-inventory.md Phase 6B, the app's CompetitionScreen): the hero (the
 * poster, the status as the server sets it, the name as the page's one h1, the owner's tagline, the join button while
 * it takes entries or why not), her own entries, the winners once it is finalized, the schedule, prizes and entry
 * rules, the rules pages, the competition's ideas, and the entries in either order. The state follows the API's status and
 * canJoin only (README «Competitions: the status follows the schedule», #42). Joining is a sheet (JoinCompetitionModal);
 * a guest is asked to sign in first. A competition that doesn't exist says so (noindex); a failure says so with a retry.
 */
const ImSpecialContestPage = () => {
  const { t } = useTranslation();
  const [joinOpen, setJoinOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const query = useGetCompetition(COMPETITION_SLUG);
  const competition = query.data;
  const { data: participations } = useGetMyParticipations();
  const me = useGetLoggedInUser();
  const member = Boolean(me.data?.userName) || (Boolean(Cookies.get(TOKEN_KEY)) && me.isLoading);
  const joinable = canJoinNow(competition);

  const openJoin = () => (member ? setJoinOpen(true) : setSignInOpen(true));

  if (query.error?.status === 404) {
    return (
      <Container width="text" className="pt-6 lg:pt-8">
        <Helmet>
          <title>{t("contest.notFound.pageTitle")}</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <EmptyState
          icon={Trophy}
          titleAs="h1"
          title={t("contest.notFound.title")}
          description={t("contest.notFound.message")}
          action={
            <Button variant="primary" size="compact" href="/search">
              {t("contest.notFound.discover")}
            </Button>
          }
        />
      </Container>
    );
  }

  return (
    <>
      <CompetitionMeta competition={competition} />
      <Container className="flex flex-col gap-10 pt-6 lg:gap-14 lg:pt-10">
        {competition ? (
          <>
            <CompetitionHero competition={competition} tagline={TAGLINE} onJoin={openJoin} />
            <MyEntries entries={myEntriesIn(participations, competition.id)} />
            <Winners competition={competition} />
            <CompetitionDetails competition={competition} />
            <CompetitionThemes themes={THEMES} note={THEMES_NOTE} />
            <CompetitionEntries competition={competition} canJoin={joinable} onJoin={openJoin} />
          </>
        ) : query.error ? (
          <div>
            <h1 className="sr-only">{FALLBACK_TITLE}</h1>
            <ErrorState
              error={query.error}
              message={t("ui.loadFailed")}
              onRetry={() => query.refetch()}
              retrying={query.isFetching}
              className="py-16"
            />
          </div>
        ) : (
          <CompetitionSkeleton title={FALLBACK_TITLE} />
        )}
      </Container>
      {competition && (
        <JoinCompetitionModal
          isOpen={joinOpen}
          onClose={() => setJoinOpen(false)}
          competitionId={competition.id}
          competitionName={competition.name}
        />
      )}
      <AuthRequiredModal
        isOpen={signInOpen}
        onClose={() => setSignInOpen(false)}
        action={t("contest.sheet.signIn")}
        returnTo={PATH}
      />
    </>
  );
};

export default ImSpecialContestPage;
