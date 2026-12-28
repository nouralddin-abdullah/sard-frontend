import "../../locale/frames";
import { lazy, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleUserRound, Coins } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../components/auth/FormAlert";
import PageMeta from "../../components/common/PageMeta";
import { ALL, MINE, chosenFrame, framesIn, partsOf, shelfOf } from "../../components/frames/frame-model";
import { balancePoints } from "../../components/profile/wallet/wallet-format";
import { useFramesSwitch } from "../../hooks/app/useAppConfig";
import { signedInToken, useFrameShop, useWearFrame } from "../../hooks/frames/useFrames";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Anchor from "../../ui/Anchor";
import ChoiceChips from "../../ui/ChoiceChips";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import ErrorState from "../../ui/ErrorState";
import Icon from "../../ui/Icon";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatNumber } from "../../ui/format";
import { walletPath } from "../../ui/layout/nav";
import { scrollBehavior } from "../../ui/useMediaQuery";
import { userIdOf } from "../../utils/token-role";
import BuySheet from "./BuySheet";
import FrameGrid, { FrameGridSkeleton } from "./FrameGrid";
import FrameStage from "./FrameStage";
import { failureWords } from "./failure-words";

// What an address that isn't there shows, for as long as there are no frames.
const NotFound = lazy(() => import("../not-found/page"));

// The large picture over the frames; from lg beside them, staying in view while they scroll.
const LAYOUT = "flex flex-col gap-5 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-10";

/** The page's shape while it loads: the large picture with its words and button, the chips, the grid. */
const ShopSkeleton = () => (
  <SkeletonRegion className={LAYOUT}>
    <span className="flex flex-col items-center lg:rounded-card lg:bg-surface-container lg:p-6">
      <Skeleton variant="avatar" className="m-4.5 size-44 lg:m-6 lg:size-60" />
      <Skeleton variant="text" className="mt-1 w-32 text-headline-sm" />
      <Skeleton variant="text" className="mt-0.5 w-3/5 text-body-md" />
      <Skeleton className="mt-3.5 h-12 w-full rounded-full" />
    </span>
    <span className="flex min-w-0 flex-col gap-4">
      <span className="flex gap-2">
        {["w-14", "w-18", "w-18", "w-20"].map((width, index) => (
          <Skeleton key={index} className={`h-8 rounded-full ${width}`} />
        ))}
      </span>
      <FrameGridSkeleton />
    </span>
  </SkeletonRegion>
);

const Shop = ({ shop, me, token, isMember, onAct, onAccountChanged }) => {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const wear = useWearFrame(token, {
    onError: (error) => (error.code === "AccountChanged" ? onAccountChanged() : toast.error(failureWords(t, error))),
  });
  const stage = useRef(null);
  const [chosenPart, setPart] = useState(ALL);
  const [isBuying, setIsBuying] = useState(false);
  // The one in the sheet keeps its place there: while that closes, and when it has left the shop meanwhile.
  const [asked, setAsked] = useState(null);
  const [said, setSaid] = useState("");

  const { frames, worn } = shop;
  if (frames.length === 0) {
    return <EmptyState icon={CircleUserRound} title={t("frames.none.title")} description={t("frames.none.message")} />;
  }

  const frame = chosenFrame(shop, params.get("frame"));
  const parts = partsOf(frames, { isMember });
  // One that emptied since she chose it.
  const part = parts.includes(chosenPart) ? chosenPart : ALL;
  const shown = framesIn(frames, part);
  const nameOf = (value) => shelfOf(value) ?? t(`frames.parts.${value}`);
  const inSheet = asked && frames.find((one) => one.key === asked.key);

  const choose = (key) => {
    onAct();
    setSaid("");
    setParams({ frame: key }, { replace: true });
    // Further down the grid of a phone the large picture is out of sight.
    if (stage.current?.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };
  const sayWorn = (one) => setSaid(one ? t("frames.putOnDone", { name: one.name }) : t("frames.takenOff"));
  const putOn = (key) => {
    onAct();
    wear.mutate(key, { onSuccess: () => sayWorn(key ? frame : null) });
  };

  return (
    <div className={LAYOUT}>
      <FrameStage
        ref={stage}
        frame={frame}
        shop={shop}
        me={me}
        isMember={isMember}
        isStill={isBuying}
        isWearing={wear.isPending}
        onWear={putOn}
        onBuy={() => {
          onAct();
          setAsked(frame);
          setIsBuying(true);
        }}
      >
        <p role="status" className="sr-only">
          {said}
        </p>
      </FrameStage>
      <div className="flex min-w-0 flex-col gap-4">
        <ChoiceChips
          label={t("frames.parts.label")}
          layout="scroll"
          value={part}
          onChange={setPart}
          options={parts.map((value) => ({ value, label: nameOf(value) }))}
        />
        {shown.length > 0 ? (
          <FrameGrid
            label={part === ALL ? t("frames.title") : nameOf(part)}
            frames={shown}
            me={me}
            chosen={frame.key}
            worn={worn}
            onChoose={choose}
          />
        ) : (
          part === MINE && <EmptyState icon={CircleUserRound} title={t("frames.noneMine.title")} description={t("frames.noneMine.message")} />
        )}
      </div>
      {asked && (
        <BuySheet
          key={asked.key}
          frame={inSheet ?? asked}
          isGone={!inSheet}
          balance={shop.balance}
          me={me}
          token={token}
          isMember={isMember}
          open={isBuying}
          onClose={() => setIsBuying(false)}
          onWorn={sayWorn}
          onAccountChanged={onAccountChanged}
        />
      )}
    </div>
  );
};

/** Her points, a way to the wallet. */
const Balance = ({ balance, me }) => {
  const { t } = useTranslation();
  return (
    <Anchor
      href={walletPath(me.userName)}
      aria-label={t("frames.balance", { points: t("frames.points", { count: Math.trunc(balance), formatted: formatNumber(Math.trunc(balance)) }) })}
      className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface-container-high px-3 text-title-sm text-on-surface tabular-nums hit-target state-layer"
    >
      <Icon icon={Coins} size={16} />
      <bdi dir="ltr">{balancePoints(balance)}</bdi>
    </Anchor>
  );
};

/**
 * «الإطارات», /frames (docs/design/web-design-system.md §11.18; the app's page): the shop of avatar frames. Her own picture,
 * large, with the frame she pressed, moving, and the one button of what can be done with it; under it (beside it from lg) the
 * shelves as chips and all frames, still. ?frame={key} opens it at one. Buying asks in a sheet (BuySheet).
 *
 * A guest sees the same with a plain picture, and signs in to buy. While the app config doesn't say there are frames, this is
 * the page of an address that isn't there, and nothing of them is asked for. Not a search result, as /badges: public/_headers
 * sends noindex, and the page says the same.
 *
 * The shop on the page is one member's, whoever another tab signs in meanwhile: at the next press she would do something as
 * (`onAccountChanged`) nothing is sent, and the page is read anew as whoever is signed in now, and says so.
 */
const FramesPage = () => {
  const { t } = useTranslation();
  const frames = useFramesSwitch();
  const queryClient = useQueryClient();
  const user = useGetLoggedInUser();
  const [token, setToken] = useState(signedInToken);
  const [hasChanged, setHasChanged] = useState(false);
  const shop = useFrameShop({ enabled: frames.on, token });

  // Her profile may be another's than the shop: another tab has signed somebody in since one of the two was read. The shop
  // follows, or the profile that was kept is read once more.
  const isAnothers = Boolean(user.data?.id) && userIdOf(token) !== null && userIdOf(token).toLowerCase() !== user.data.id.toLowerCase();
  const readFor = useRef(null);
  useEffect(() => {
    if (!isAnothers) return;
    if (signedInToken() !== token) {
      setToken(signedInToken());
      setHasChanged(true);
      return;
    }
    if (readFor.current === token) return;
    readFor.current = token;
    queryClient.resetQueries({ queryKey: ["me"] });
  }, [isAnothers, token, queryClient]);

  if (frames.failed) {
    return (
      <Container className="pt-6 lg:pt-8">
        <ErrorState error={frames.error} onRetry={() => frames.refetch()} retrying={frames.isFetching} />
      </Container>
    );
  }
  if (!frames.on && !frames.pending) return <NotFound />;

  // The server says whose shop it answered: a session that ended is a guest's.
  const isKnown = Boolean(shop.data) && !(token && user.isLoading) && !(isAnothers && readFor.current !== token);
  const isMember = isKnown && Boolean(user.data?.userName) && shop.data.balance !== null;
  const me = {
    userName: user.data?.userName,
    name: user.data?.displayName?.trim() || user.data?.userName || "",
    photo: user.data?.profilePhoto ?? null,
  };

  let body = <ShopSkeleton />;
  if (isKnown) {
    body = (
      <Shop
        shop={shop.data}
        me={me}
        token={token}
        isMember={isMember}
        onAct={() => setHasChanged(false)}
        onAccountChanged={() => {
          setHasChanged(true);
          setToken(signedInToken());
          queryClient.resetQueries({ queryKey: ["me"] });
        }}
      />
    );
  } else if (shop.isError) body = <ErrorState error={shop.error} onRetry={() => shop.refetch()} retrying={shop.isFetching} />;

  return (
    <Container className="flex flex-col gap-2 pt-6 lg:gap-6 lg:pt-8">
      {/* What the page is waits for the server's word that there are frames; its place is kept. */}
      {frames.on ? (
        <>
          <PageMeta title="الإطارات | سرد" description={t("frames.about")} robots="noindex" />
          <div className="flex min-h-9 items-center justify-between gap-4">
            <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("frames.title")}</h1>
            {isMember && <Balance balance={shop.data.balance} me={me} />}
          </div>
        </>
      ) : (
        <Skeleton variant="text" className="w-28 text-headline-sm lg:text-headline-md" />
      )}
      {hasChanged && <FormAlert className="my-2">{t("frames.accountChanged")}</FormAlert>}
      {body}
    </Container>
  );
};

export default FramesPage;
