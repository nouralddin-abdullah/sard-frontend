import "../../locale/badges";
import "../../locale/profile";
import { lazy, useEffect, useState } from "react";
import { Award, House, UserRoundX } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import BadgeGrid, { BadgeGridSkeleton } from "../../components/badges/BadgeGrid";
import EarnedBadgeSheet from "../../components/badges/EarnedBadgeSheet";
import { levelWords } from "../../components/badges/badge-model";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useBadgesSwitch } from "../../hooks/app/useAppConfig";
import { useMemberBadges } from "../../hooks/badges/useBadges";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { useGetUserByUsername } from "../../hooks/user/useGetUserByUsername";
import Avatar from "../../ui/Avatar";
import Breadcrumbs from "../../ui/Breadcrumbs";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import NameBadge from "../../ui/NameBadge";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { displayNameOf, freshUrl, profilePath, profileView } from "../profile/member/profile-state";

const NotFound = lazy(() => import("../not-found/page"));

/** The badges themselves: each at its highest level, one opening in a sheet. */
const Earned = ({ badges, name }) => {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const openedBadge = badges.find((badge) => badge.key === opened);
  if (badges.length === 0) {
    return <EmptyState icon={Award} title={t("badges.member.none")} description={t("badges.member.noneMessage")} />;
  }
  return (
    <>
      <BadgeGrid
        label={t("badges.member.title", { name })}
        cells={badges.map((badge) => ({
          key: badge.key,
          image: badge.image,
          name: badge.name,
          line: levelWords(t, badge.level, badge.levels) ?? badge.did,
        }))}
        onOpen={(key) => {
          setOpened(key);
          setIsOpen(true);
        }}
      />
      {openedBadge && <EarnedBadgeSheet badge={openedBadge} open={isOpen} onClose={() => setIsOpen(false)} />}
    </>
  );
};

/**
 * What a member has earned, /profile/:username/badges, for anybody who may see their profile: the member with the badge
 * they wear, then their badges in the page's order. Her own address leads to /badges, and an old user name to the current
 * one, as the profile's. The page of an address that isn't there while there are no badges. Not a search result.
 */
const MemberBadgesPage = () => {
  const { t } = useTranslation();
  const { username } = useParams();
  const navigate = useNavigate();
  const badges = useBadgesSwitch();
  const me = useGetLoggedInUser();
  const waitsForMe = Boolean(Cookies.get(TOKEN_KEY)) && me.isLoading;
  const isMine = Boolean(me.data?.userName) && me.data.userName.toLowerCase() === username?.toLowerCase();
  const enabled = badges.on && !waitsForMe && !isMine;
  const profile = useGetUserByUsername(enabled ? username : null);
  const earned = useMemberBadges(username, { enabled });

  const currentName = profile.data?.userName;
  useEffect(() => {
    if (!currentName || currentName.toLowerCase() === username.toLowerCase()) return;
    navigate(`${profilePath(currentName)}/badges`, { replace: true });
  }, [currentName, username, navigate]);

  if (badges.failed) {
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <ErrorState error={badges.error} onRetry={() => badges.refetch()} retrying={badges.isFetching} />
      </Container>
    );
  }
  if (!badges.on && !badges.pending) return <NotFound />;
  if (badges.on && isMine) return <Navigate to="/badges" replace />;

  const user = profile.data;
  const view = profileView({ user, pending: profile.isPending, error: profile.error });
  if (view === "missing") {
    return (
      <Container width="content" className="pt-6">
        <PageMeta title={`${username} | سرد`} robots="noindex" />
        <EmptyState
          icon={UserRoundX}
          titleAs="h1"
          title={t("profile.missing.title")}
          description={t("profile.missing.message")}
          action={
            <Button href="/" size="compact" icon={House}>
              {t("profile.missing.home")}
            </Button>
          }
        />
      </Container>
    );
  }

  if (view === "loading") {
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <SkeletonRegion className="flex flex-col gap-6">
          <Skeleton variant="text" className="w-40 text-body-sm" />
          <span className="flex items-center gap-4">
            <Skeleton variant="avatar" className="size-16 shrink-0" />
            <Skeleton variant="text" className="w-48 text-headline-sm lg:text-headline-md" />
          </span>
          <BadgeGridSkeleton cells={6} />
        </SkeletonRegion>
      </Container>
    );
  }

  const name = displayNameOf(user, username);
  let body = (
    <SkeletonRegion>
      <BadgeGridSkeleton cells={6} />
    </SkeletonRegion>
  );
  const failed = view === "failed" ? profile : earned.isError && !earned.data ? earned : null;
  if (failed) {
    body = <ErrorState error={failed.error} message={t("badges.member.loadFailed")} onRetry={() => failed.refetch()} retrying={failed.isFetching} />;
  } else if (earned.data) body = <Earned badges={earned.data.badges} name={name} />;

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <PageMeta title={`شارات ${name} | سرد`} robots="noindex, follow" />
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          items={[{ label: "سرد", href: "/" }, { label: <bdi>{name}</bdi>, href: profilePath(user?.userName ?? username) }, { label: t("badges.title") }]}
        />
        <div className="flex items-center gap-4">
          <Avatar src={freshUrl(user?.profilePhoto, profile.dataUpdatedAt)} name={name} size={64} decorative frame={user?.frame} />
          <h1 className="min-w-0 flex-1 text-headline-sm break-words text-on-surface lg:text-headline-md">
            {t("badges.member.title", { name: `\u2068${name}\u2069` })}
            <NameBadge badge={user?.badge} size={28} inline />
          </h1>
        </div>
      </div>
      {body}
    </Container>
  );
};

export default MemberBadgesPage;
