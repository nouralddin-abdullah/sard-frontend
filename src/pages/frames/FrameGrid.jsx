import { Check, Coins, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import Avatar from "../../ui/Avatar";
import Icon from "../../ui/Icon";
import Skeleton from "../../ui/Skeleton";
import { formatNumber } from "../../ui/format";
import { cx } from "../../utils/cx";

// Three across on a phone, as the picture with its frame needs; two where the text is so large that a third is too narrow.
const COLUMNS = "grid grid-cols-3 gap-2 max-[17rem]:grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5";

/** The line under a frame's name: that she wears it or has it, else its price, else the badge that gives it. */
const ItemLine = ({ frame, isWorn }) => {
  const { t } = useTranslation();
  if (frame.owned) {
    return (
      <span className="flex items-center gap-1 text-on-surface">
        <Icon icon={Check} size={14} strokeWidth={2.5} />
        {t(isWorn ? "frames.item.worn" : "frames.item.owned")}
      </span>
    );
  }
  if (frame.price === null) {
    return (
      <span className="flex min-w-0 items-start gap-1">
        {frame.badge && <Icon icon={Lock} size={12} className="mt-1" />}
        <span className="line-clamp-2 min-w-0 break-words">{frame.badge && t("frames.item.byBadge", { name: frame.badge.name })}</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 tabular-nums">
      <Icon icon={Coins} size={14} />
      <span aria-hidden="true">{formatNumber(frame.price)}</span>
      <span className="sr-only">{t("frames.points", { count: frame.price, formatted: formatNumber(frame.price) })}</span>
    </span>
  );
};

/**
 * The frames, each round her own picture (docs/design/web-design-system.md §11.18). A press puts one on the large picture
 * (`onChoose(key)`) and buys nothing; the one that is there is the pressed one.
 */
const FrameGrid = ({ label, frames, me, chosen, worn, onChoose }) => (
  <ul aria-label={label} className={COLUMNS}>
    {frames.map((frame) => (
      <li key={frame.key} className="min-w-0">
        <button
          type="button"
          data-frame={frame.key}
          aria-pressed={frame.key === chosen}
          onClick={() => onChoose(frame.key)}
          className={cx(
            "relative flex h-full w-full flex-col items-center rounded-card px-0.5 pt-2.5 pb-3 text-center text-on-surface state-layer",
            frame.key === chosen && "bg-surface-container-high"
          )}
        >
          <span className="m-2 flex">
            <Avatar src={me.photo} name={me.name} size={76} decorative frame={frame} />
          </span>
          <span className="line-clamp-2 max-w-full text-title-sm break-words">
            {frame.name}
            <span className="sr-only">، </span>
          </span>
          <span className="mt-0.5 flex max-w-full text-body-sm text-on-surface-variant">
            <ItemLine frame={frame} isWorn={frame.key === worn} />
          </span>
        </button>
      </li>
    ))}
  </ul>
);

/** The grid's shape while it loads. */
export const FrameGridSkeleton = ({ cells = 12 }) => (
  <span className={COLUMNS}>
    {Array.from({ length: cells }, (_, index) => (
      <span key={index} className="flex flex-col items-center px-1.5 pt-2.5 pb-3">
        <Skeleton variant="avatar" className="m-2 size-19" />
        <Skeleton variant="text" className="w-4/5 text-title-sm" />
        <Skeleton variant="text" className="mt-0.5 w-2/5 text-body-sm" />
      </span>
    ))}
  </span>
);

export default FrameGrid;
