import { useTranslation } from "react-i18next";
import BadgePicture from "../../ui/BadgePicture";
import Pill from "../../ui/Pill";
import Skeleton from "../../ui/Skeleton";
import { cx } from "../../utils/cx";

// Three across on a phone, more on a wider screen, and two where the text is so large that a third is too narrow.
const COLUMNS = "grid grid-cols-3 gap-x-2 gap-y-5 max-[17rem]:grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 lg:gap-x-3 lg:gap-y-7";

/**
 * Badges in a grid (docs/design/web-design-system.md §11.17). Each cell ({ key, image, name, line, earned, isNew }) is one
 * button: the picture, in greys while it isn't earned, the name, and a line about it; «جديدة» on one she sees for the
 * first time. `onOpen(key)` opens it.
 */
const BadgeGrid = ({ label, cells, onOpen }) => {
  const { t } = useTranslation();
  return (
    <ul aria-label={label} className={COLUMNS}>
      {cells.map(({ key, image, name, line, earned = true, isNew = false }) => (
        <li key={key} className="min-w-0">
          <button
            type="button"
            aria-haspopup="dialog"
            data-badge={key}
            onClick={() => onOpen(key)}
            className="relative flex h-full w-full flex-col items-center gap-1 rounded-card px-1 pt-1 pb-2 text-center state-layer"
          >
            <BadgePicture src={image} earned={earned} className="w-full max-w-28 lg:max-w-32" />
            <span className={cx("line-clamp-2 max-w-full text-title-sm break-words", earned ? "text-on-surface" : "text-on-surface-variant")}>
              {name}
              {!earned && <span className="sr-only">{`، ${t("badges.notYet")}`}</span>}
            </span>
            <span className="line-clamp-3 max-w-full text-body-sm break-words text-on-surface-variant">{line}</span>
            {isNew && (
              <Pill variant="new" className="absolute start-1 top-1">
                {t("badges.new")}
              </Pill>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
};

/** The grid's shape while it loads. */
export const BadgeGridSkeleton = ({ cells = 12 }) => (
  <span className={COLUMNS}>
    {Array.from({ length: cells }, (_, index) => (
      <span key={index} className="flex flex-col items-center gap-1 px-1 pt-1 pb-2">
        <span className="flex aspect-square w-full max-w-28 p-2 lg:max-w-32">
          <Skeleton variant="avatar" className="size-full" />
        </span>
        <Skeleton variant="text" className="w-3/5 text-title-sm" />
        <Skeleton variant="text" className="w-4/5 text-body-sm" />
      </span>
    ))}
  </span>
);

export default BadgeGrid;
