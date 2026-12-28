import { Ban, CalendarDays, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import FollowToggle from "../../../components/common/FollowToggle";
import BlockToggle from "../../../components/profile/BlockToggle";
import { framePath } from "../../../components/frames/frame-model";
import { useFramesSwitch } from "../../../hooks/app/useAppConfig";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import NameBadge from "../../../ui/NameBadge";
import { formatMonth } from "../../../ui/format";
import { DESKTOP } from "../../../ui/layout/breakpoints";
import useMediaQuery from "../../../ui/useMediaQuery";
import BadgesStrip from "./BadgesStrip";
import FramesRow from "./FramesRow";
import ProfileStats from "./ProfileStats";
import SocialLinks from "./SocialLinks";
import { freshUrl } from "./profile-state";

/**
 * The top of a profile (docs/design/page-inventory.md Phase 3B; the app's ProfileHeader), under the banner
 * (ProfileBanner; on desktop the start column beside the tabs): the avatar over the banner's edge (96 on phones, 128
 * from lg, ringed in the page colour, or in the frame they wear, which moves and leads to it in the shop), then at the end the actions: «تعديل الملف» on her
 * own profile; on someone else's the follow button (signed out, it asks to sign in) and, signed in, the «خيارات الحساب»
 * menu with blocking (BlockToggle: while blocked, «إلغاء الحظر» takes the follow button's place). Then the h1 (the
 * display name, as the SEO worker's page, with the badge they wear), @username, what a block hides, the bio (dir="auto",
 * its line breaks kept), the links, «في سرد منذ …», the counts (followers and following open the list sheet) and the
 * member's badges (BadgesStrip); on her own also the way to the frames' shop (FramesRow).
 */
const ProfileHeader = ({ user, own, signedIn, name, imageVersion, onOpenFollows }) => {
  const { t } = useTranslation();
  const frames = useFramesSwitch();
  const isDesktop = useMediaQuery(DESKTOP);
  const blocked = !own && Boolean(user.isBlockedByMe);
  const photo = freshUrl(user.profilePhoto, imageVersion);
  const joined = formatMonth(user.createdAt);

  let actions;
  if (own) {
    actions = (
      <Button href="/settings" variant="tonal" size="compact" icon={Pencil}>
        {t("profile.header.editProfile")}
      </Button>
    );
  } else {
    actions = (
      <>
        {/* While blocked there is no following (the API refuses it): unblocking comes first, in BlockToggle. */}
        {!blocked && <FollowToggle isFollowing={user.isFollowing} userId={user.id} compact />}
        {signedIn && user.id && <BlockToggle userId={user.id} displayName={name} isBlocked={blocked} />}
      </>
    );
  }

  return (
    <header className="flex min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3">
        <span className="relative -mt-12 shrink-0 rounded-full bg-surface ring-4 ring-surface lg:-mt-16">
          {/* 96 on phones, 128 from lg (DS §11.11): the Avatar has one size, so each sits in a box shown at its width. */}
          <span className="flex lg:hidden">
            <Avatar src={photo} name={name} size={96} decorative frame={user.frame} moving={!isDesktop} />
          </span>
          <span className="hidden lg:flex">
            <Avatar src={photo} name={name} size={128} decorative frame={user.frame} moving={isDesktop} />
          </span>
          {frames.on && user.frame && (
            <Anchor
              href={framePath(user.frame.key)}
              aria-label={t("frames.open", { name: user.frame.name })}
              className="absolute inset-0 rounded-full"
            />
          )}
        </span>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 pt-3">{actions}</div>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        <div className="flex min-w-0 flex-col">
          {/* tabIndex -1: focus comes here when a sheet closes on something that is gone (a post she deleted). */}
          <h1 tabIndex={-1} className="text-headline-sm break-words text-on-surface lg:text-headline-md">
            <bdi>{name}</bdi>
            <NameBadge badge={user.badge} size={28} inline />
          </h1>
          {user.userName && (
            <p className="truncate text-body-md text-on-surface-variant">
              <bdi dir="ltr">@{user.userName}</bdi>
            </p>
          )}
        </div>

        {blocked && (
          <p className="flex items-start gap-2 text-body-sm text-on-surface-variant">
            <Icon icon={Ban} size={16} className="mt-0.5" />
            {t("profile.header.blockedNote")}
          </p>
        )}

        {user.userBio?.trim() && (
          <p dir="auto" className="max-w-text text-body-lg break-words whitespace-pre-line text-on-surface">
            {user.userBio.trim()}
          </p>
        )}

        <SocialLinks user={user} />

        {joined && (
          <p className="flex items-center gap-1 text-body-sm text-on-surface-variant">
            <Icon icon={CalendarDays} size={16} />
            {t("profile.header.joined", { date: joined })}
          </p>
        )}

        <ProfileStats user={user} own={own} onOpenFollows={onOpenFollows} />

        {own && <FramesRow user={user} name={name} photo={photo} />}

        {user.userName && <BadgesStrip user={user} own={own} />}
      </div>
    </header>
  );
};

export default ProfileHeader;
