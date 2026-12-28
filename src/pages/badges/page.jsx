import "../../locale/badges";
import { lazy, useEffect, useMemo, useRef, useState } from "react";
import { Award } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import BadgeGrid, { BadgeGridSkeleton } from "../../components/badges/BadgeGrid";
import { earnedOf, groupsOf, isEarned, lineOf, shownLevel } from "../../components/badges/badge-model";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useBadgesSwitch } from "../../hooks/app/useAppConfig";
import { useMarkBadgesSeen, useMyBadges, useNewBadges, useShowBadgesOnProfile } from "../../hooks/badges/useBadges";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import ChoiceChips from "../../ui/ChoiceChips";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import Switch from "../../ui/Switch";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";
import BadgeSheet from "./BadgeSheet";
import ChooseBadgeSheet from "./ChooseBadgeSheet";
import NameCard from "./NameCard";

// What an address that isn't there shows, for as long as there are no badges.
const NotFound = lazy(() => import("../not-found/page"));

const PATH = "/badges";
const ALL = "all";

/** The page's shape while it loads: the card of her name, the chips, the grid. */
const BadgesSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-6">
    <Skeleton className="h-20 rounded-card" />
    <span className="flex gap-2">
      {["w-14", "w-18", "w-18", "w-20"].map((width, index) => (
        <Skeleton key={index} className={`h-8 rounded-full ${width}`} />
      ))}
    </span>
    <BadgeGridSkeleton />
  </SkeletonRegion>
);

const MyBadges = ({ me, mine, onReadAgain }) => {
  const { t } = useTranslation();
  const { worn, badges, onProfile } = mine;
  const showOnProfile = useShowBadgesOnProfile();
  const [chosenGroup, setGroup] = useState(ALL);
  // The one opened keeps its place in the sheet while that closes.
  const [opened, setOpened] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isChoosing, setIsChoosing] = useState(false);
  const [wasChoosing, setWasChoosing] = useState(false);

  // What is new is marked for as long as the page is open, and the server is told once it has been shown: only what the
  // page shows as hers. When there is news of more than that, the page is of before it (it is kept for a while), and is
  // read again first.
  const { data: fresh } = useNewBadges();
  const { mutate: markSeen } = useMarkBadgesSeen();
  const [isUpToDate, setIsUpToDate] = useState(false);
  const news = useMemo(() => {
    const levels = new Map(badges.map((badge) => [badge.key, badge.level]));
    return (fresh?.badges ?? []).filter(({ key, level }) => levels.get(key) >= level);
  }, [fresh, badges]);
  const isBehind = news.length < (fresh?.badges?.length ?? 0) && !isUpToDate;
  const told = useRef(false);
  useEffect(() => {
    if (isBehind) {
      onReadAgain().finally(() => setIsUpToDate(true));
      return;
    }
    if (told.current || news.length === 0) return;
    told.current = true;
    markSeen(news.map(({ key, level }) => ({ key, level })));
  }, [isBehind, news, markSeen, onReadAgain]);
  const newKeys = useMemo(() => new Set(news.map((badge) => badge.key)), [news]);

  if (badges.length === 0) {
    return <EmptyState icon={Award} title={t("badges.none.title")} description={t("badges.none.message")} />;
  }

  const groups = groupsOf(badges);
  // One that emptied since she chose it.
  const group = groups.includes(chosenGroup) ? chosenGroup : ALL;
  const shown = group === ALL ? badges : badges.filter((badge) => badge.group === group);
  const hasAny = earnedOf(badges).length > 0;
  const openedBadge = badges.find((badge) => badge.key === opened);

  const toggleOnProfile = (on) => {
    if (showOnProfile.isPending) return;
    showOnProfile.mutate(on, { onError: (error) => toast.error(error.message) });
  };

  return (
    <div className="flex flex-col gap-6">
      <NameCard
        me={me}
        badge={worn}
        above={t(worn ? "badges.worn.now" : hasAny ? "badges.worn.none" : "badges.worn.first")}
        action={
          hasAny && (
            <Button
              variant="link"
              size="compact"
              aria-haspopup="dialog"
              onClick={() => {
                setWasChoosing(true);
                setIsChoosing(true);
              }}
            >
              {t(worn ? "badges.worn.change" : "badges.worn.pick")}
            </Button>
          )
        }
      />
      {groups.length > 1 && (
        <ChoiceChips
          label={t("badges.groups.label")}
          layout="scroll"
          value={group}
          onChange={setGroup}
          options={[{ value: ALL, label: t("badges.all") }, ...groups.map((value) => ({ value, label: t(`badges.groups.${value}`) }))]}
        />
      )}
      <BadgeGrid
        label={group === ALL ? t("badges.list") : t(`badges.groups.${group}`)}
        cells={shown.map((badge) => ({
          key: badge.key,
          image: shownLevel(badge).image,
          name: badge.name,
          line: lineOf(t, badge),
          earned: isEarned(badge),
          isNew: newKeys.has(badge.key),
        }))}
        onOpen={(key) => {
          setOpened(key);
          setIsOpen(true);
        }}
      />
      <Card>
        <Switch
          label={t("badges.onProfile.label")}
          description={t("badges.onProfile.hint")}
          checked={onProfile !== false}
          onChange={toggleOnProfile}
        />
      </Card>
      {openedBadge && (
        <BadgeSheet
          key={openedBadge.key}
          badge={openedBadge}
          isWorn={worn?.key === openedBadge.key}
          open={isOpen}
          onClose={() => setIsOpen(false)}
        />
      )}
      {wasChoosing && (
        <ChooseBadgeSheet me={me} badges={badges} worn={worn} open={isChoosing} onClose={() => setIsChoosing(false)} />
      )}
    </div>
  );
};

/**
 * «الشارات», /badges (docs/design/web-design-system.md §11.17; the app's page): what stands beside her name now with
 * «تغيير», the parts as chips, every badge there is, in colour with its level where she has it and in greys with what is
 * missing where she hasn't, a mark on what is new, and at the end whether others see them on her profile. A badge opens in
 * a sheet (BadgeSheet).
 *
 * While the app config doesn't say there are badges, this is the page of an address that isn't there, and nothing of them is
 * asked for. A guest is asked to sign in. Not a search result: public/_headers sends noindex, and the page says the same.
 */
const BadgesPage = () => {
  const { t } = useTranslation();
  const badges = useBadgesSwitch();
  const me = useGetLoggedInUser();
  const isSignedIn = Boolean(Cookies.get(TOKEN_KEY)) && (me.isLoading || Boolean(me.data?.userName));
  const mine = useMyBadges({ enabled: badges.on && isSignedIn });

  if (badges.failed) {
    return (
      <Container width="content" className="pt-6 lg:pt-8">
        <ErrorState error={badges.error} onRetry={() => badges.refetch()} retrying={badges.isFetching} />
      </Container>
    );
  }
  if (!badges.on && !badges.pending) return <NotFound />;
  if (badges.on && !isSignedIn) {
    return (
      <>
        <PageMeta title="الشارات | سرد" robots="noindex" />
        <GuestEmptyState path={PATH} icon={Award} title={t("badges.title")} message={t("badges.guest.message")} description={t("badges.guest.description")} />
      </>
    );
  }

  let body = <BadgesSkeleton />;
  if (mine.data && me.data) body = <MyBadges me={me.data} mine={mine.data} onReadAgain={mine.refetch} />;
  else if (mine.isError) body = <ErrorState error={mine.error} onRetry={() => mine.refetch()} retrying={mine.isFetching} />;

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:pt-8">
      {/* What the page is waits for the server's word that there are badges; its place is kept. */}
      {badges.on ? (
        <>
          <PageMeta title="الشارات | سرد" robots="noindex" />
          <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("badges.title")}</h1>
        </>
      ) : (
        <Skeleton variant="text" className="w-28 text-headline-sm lg:text-headline-md" />
      )}
      {body}
    </Container>
  );
};

export default BadgesPage;
