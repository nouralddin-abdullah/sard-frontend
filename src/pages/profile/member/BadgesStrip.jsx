import { ChevronRight, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { memberStrip, ownStrip } from "../../../components/badges/badge-model";
import { useBadgesSwitch } from "../../../hooks/app/useAppConfig";
import { useMemberBadges, useMyBadges } from "../../../hooks/badges/useBadges";
import Anchor from "../../../ui/Anchor";
import BadgePicture from "../../../ui/BadgePicture";
import Icon from "../../../ui/Icon";
import Skeleton from "../../../ui/Skeleton";
import { formatNumber } from "../../../ui/format";
import { profilePath } from "./profile-state";

// As tall as the strip with its pictures, near enough that little moves when it comes.
const RESERVED = "h-34 rounded-card";

/**
 * «الشارات» on a profile (docs/design/web-design-system.md §11.17): the first five badges the member has, all of it one
 * link to the page of them. On her own there is a line of how they are earned while she has none, and a lock while she
 * keeps them to herself; on another's there is nothing then. Nothing at all while the app config doesn't say there are
 * badges. Another member who wears one has at least that: only then is the strip's place kept while it loads.
 */
const BadgesStrip = ({ user, own }) => {
  const { t } = useTranslation();
  const badges = useBadgesSwitch();
  const mine = useMyBadges({ enabled: badges.on && own });
  const theirs = useMemberBadges(user.userName, { enabled: badges.on && !own });
  const query = own ? mine : theirs;

  if (!badges.on) return null;
  if (query.isPending) return own || user.badge ? <Skeleton className={RESERVED} /> : null;
  // Of hers that couldn't be read there is the way to the page, which can be tried again.
  const isUnknown = !query.data;
  if (isUnknown && (!own || query.error?.code === "BadgesOff")) return null;
  const { pictures, count, hidden } = isUnknown
    ? { pictures: [], count: null, hidden: false }
    : own
      ? ownStrip(query.data)
      : memberStrip(query.data);
  if (!isUnknown && pictures.length === 0) return null;

  return (
    <section className="relative flex flex-col gap-2 rounded-card bg-surface-container p-4 state-layer">
      <h2 className="flex items-center gap-1.5 text-title-md text-on-surface">
        {/* The whole strip is this link. */}
        <Anchor
          href={own ? "/badges" : `${profilePath(user.userName)}/badges`}
          aria-label={count ? t("badges.strip.count", { count, formatted: formatNumber(count) }) : undefined}
          className="flex min-w-0 flex-1 items-center gap-1.5 outline-hidden before:absolute before:inset-0 before:rounded-card focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent"
        >
          <span className="min-w-0 truncate">{t("badges.title")}</span>
          {hidden && <Icon icon={Lock} size={14} className="text-on-surface-variant" />}
          <span className="ms-auto flex shrink-0 items-center gap-0.5 text-label-lg text-accent-text">
            {Boolean(count) && t("badges.strip.all", { formatted: formatNumber(count) })}
            <Icon icon={ChevronRight} size={16} mirror className={count ? undefined : "text-on-surface-variant"} />
          </span>
        </Anchor>
      </h2>
      {hidden && <p className="text-body-sm text-on-surface-variant">{t("badges.strip.hidden")}</p>}
      {count === 0 && <p className="text-body-sm text-on-surface-variant">{t("badges.strip.invite")}</p>}
      {pictures.length > 0 && (
        <div aria-hidden="true" className="flex gap-2">
          {pictures.map(({ key, image }) => (
            <BadgePicture key={key} src={image} earned={count > 0} className="min-w-0 flex-1 max-w-19" />
          ))}
        </div>
      )}
    </section>
  );
};

export default BadgesStrip;
