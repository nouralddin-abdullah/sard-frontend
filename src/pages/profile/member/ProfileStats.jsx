import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../../utils/cx";
import Icon from "../../../ui/Icon";
import { formatCompact } from "../../../ui/format";

/** One count: the number over its label (the app's _Count); a button when it opens something. */
const Count = ({ value, label, locked, lockedLabel, onClick }) => {
  const content = (
    <>
      <span className="text-title-md text-on-surface tabular-nums">{formatCompact(value ?? 0)}</span>
      <span className="flex items-center gap-1 text-label-md text-on-surface-variant">
        {locked && <Icon icon={Lock} size={14} />}
        {label}
        {locked && <span className="sr-only">{lockedLabel}</span>}
      </span>
    </>
  );
  const box = "flex min-h-12 min-w-12 flex-col items-start justify-center";
  if (!onClick) return <div className={box}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={cx(box, "relative -mx-2 rounded-badge px-2 text-start state-layer")}
    >
      {content}
    </button>
  );
};

/**
 * The profile's numbers (the app's profile counts): followers and following open the list sheet; the novels in the
 * library, the reviews and the comments (#54) are counts only, as before. A list the member hid (#61) keeps its real
 * count with a small lock: to a visitor «القائمة خاصة», to her «مخفية عن الآخرين» (her privacy setting, from
 * my-profile). Compact numbers («1.2 ألف»), Western digits.
 */
const ProfileStats = ({ user, own, onOpenFollows }) => {
  const { t } = useTranslation();
  const reviewsHidden = own ? user?.reviewsVisibility === "OnlyMe" : Boolean(user?.reviewsHidden);
  const commentsHidden = own ? user?.commentsVisibility === "OnlyMe" : Boolean(user?.commentsHidden);
  const lockedLabel = own ? t("profile.header.listHiddenOwn") : t("profile.header.listHidden");

  return (
    // Three a row where five don't fit (a phone, the desktop's side column): never four and one alone (the app's rule).
    <div
      role="group"
      aria-label={t("profile.header.stats")}
      className="grid grid-cols-3 gap-x-4 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-6 lg:grid lg:gap-x-4"
    >
      <Count value={user?.totalFollowers} label={t("profile.header.followers")} onClick={() => onOpenFollows("followers")} />
      <Count value={user?.totalFollowing} label={t("profile.header.following")} onClick={() => onOpenFollows("following")} />
      <Count value={user?.libraryNovelsCount} label={t("profile.header.library")} />
      <Count value={user?.reviewsCount} label={t("profile.header.reviews")} locked={reviewsHidden} lockedLabel={lockedLabel} />
      <Count value={user?.commentsCount} label={t("profile.header.comments")} locked={commentsHidden} lockedLabel={lockedLabel} />
    </div>
  );
};

export default ProfileStats;
