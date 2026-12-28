import { useTranslation } from "react-i18next";
import { actionOf, framePath, missingPoints, wayToFrame } from "../../components/frames/frame-model";
import { useBadgesSwitch } from "../../hooks/app/useAppConfig";
import { useMyBadges } from "../../hooks/badges/useBadges";
import Anchor from "../../ui/Anchor";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import ProgressBar from "../../ui/ProgressBar";
import { formatNumber } from "../../ui/format";
import { DESKTOP } from "../../ui/layout/breakpoints";
import { walletPath } from "../../ui/layout/nav";
import useMediaQuery from "../../ui/useMediaQuery";
import { cx } from "../../utils/cx";
import { rememberReturnPath } from "../../utils/return-path";

/** How many points she is short of, and the way to more. */
export const MissingPoints = ({ missing, me, className }) => {
  const { t } = useTranslation();
  return (
    <p className={cx("text-body-sm text-on-surface-variant", className)}>
      {t("frames.missing", { count: missing, formatted: formatNumber(missing) })}{" "}
      <Anchor href={walletPath(me.userName)} className="relative inline-block font-bold text-accent-text hit-target hover:underline">
        {t("frames.addPoints")}
      </Anchor>
    </p>
  );
};

/** What earns a frame: the badge's own hint, and how far she is where that is counted. */
const BadgeWay = ({ badge, isMember }) => {
  const { t } = useTranslation();
  const badges = useBadgesSwitch();
  const mine = useMyBadges({ enabled: badges.on && isMember });
  const way = wayToFrame(mine.data?.badges, badge);
  const words = way && t("frames.badge.progress", { have: formatNumber(way.have), needed: formatNumber(way.needed) });
  return (
    <div className="flex w-full flex-col gap-3 rounded-card bg-surface-container p-4 text-start lg:bg-surface-container-high">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-title-sm text-on-surface">{badge.hint}</span>
        {words && <span className="text-body-sm text-on-surface-variant tabular-nums">{words}</span>}
      </p>
      {way && <ProgressBar value={way.have} max={way.needed} label={t("frames.badge.way")} valueText={words} />}
    </div>
  );
};

const badgeWords = (t, { name, level, levels }, isOnly) => {
  const what = isOnly ? "only" : "also";
  return t(`frames.badge.${levels > 1 ? `${what}Level` : what}`, { name, level });
};

/**
 * The large picture with the frame she chose, moving, its name and line, and the one button that says what it does: «اشترِه
 * مقابل 600 نقطة» (`onBuy`, which asks first), «ارتدِه» or «اخلعه» (`onWear(key or null)`), the price alone with what she is
 * short of, or signing in, for a guest, and back to this frame. One that only a badge gives has what earns it in its place.
 */
const FrameStage = ({ frame, shop, me, isMember, isStill, isWearing, onBuy, onWear, children, ref }) => {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery(DESKTOP);
  const action = actionOf(frame, { isMember, balance: shop.balance, worn: shop.worn });
  const missing = missingPoints(frame.price ?? 0, shop.balance);
  const price = { count: frame.price ?? 0, formatted: formatNumber(frame.price ?? 0) };
  const isEarnedOnly = action === null && Boolean(frame.badge);

  // One button through all of them: focus stays where she pressed.
  const { label, ...button } =
    {
      takeOff: { label: t("frames.action.takeOff"), variant: "tonal", loading: isWearing, onClick: () => onWear(null), className: "lg:bg-surface-container-highest" },
      putOn: { label: t("frames.action.putOn"), loading: isWearing, onClick: () => onWear(frame.key) },
      buy: { label: t("frames.action.buy", price), onClick: onBuy, "aria-haspopup": "dialog" },
      save: { label: t("frames.points", price), disabled: true },
    }[action] ?? {};

  return (
    <section
      ref={ref}
      aria-labelledby="frame-name"
      className="flex flex-col items-center text-center lg:sticky lg:top-24 lg:rounded-card lg:bg-surface-container lg:p-6"
    >
      {/* As much air as the frame is wider than the picture. */}
      <span className="flex p-4.5 lg:p-6">
        <Avatar src={me.photo} name={me.name} size={isDesktop ? 240 : 176} decorative frame={frame} moving={!isStill} />
      </span>
      <div aria-live="polite" aria-atomic="true" className="mt-1 flex flex-col gap-0.5">
        <h2 id="frame-name" className="text-headline-sm text-on-surface">
          {frame.name}
        </h2>
        <p className="text-body-md text-on-surface-variant">{isEarnedOnly ? badgeWords(t, frame.badge, true) : frame.line}</p>
      </div>
      <div className="mt-3.5 flex w-full max-w-form flex-col items-center gap-2">
        {label && (
          <Button fullWidth keepFocus {...button}>
            {label}
          </Button>
        )}
        {action === "signIn" && (
          <>
            <Button fullWidth href="/login" onClick={() => rememberReturnPath(framePath(frame.key))}>
              {t("frames.action.signIn")}
            </Button>
            <p className="text-body-sm text-on-surface-variant">{t("frames.points", price)}</p>
          </>
        )}
        {action === "save" && <MissingPoints missing={missing} me={me} />}
        {isEarnedOnly && <BadgeWay badge={frame.badge} isMember={isMember} />}
        {!isEarnedOnly && !frame.owned && frame.badge && (
          <p className="text-body-sm text-on-surface-variant">{badgeWords(t, frame.badge, false)}</p>
        )}
        {children}
      </div>
    </section>
  );
};

export default FrameStage;
