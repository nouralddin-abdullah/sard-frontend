import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, CircleHelp, ListVideo, LogOut, NotebookPen, Settings, Trophy, Wallet } from "lucide-react";
import Avatar from "../Avatar";
import Menu from "../Menu";
import MenuItem from "../MenuItem";
import MenuSeparator from "../MenuSeparator";
import ThemeControl from "../theme/ThemeControl";
import { useTheme } from "../theme/useTheme";
import useMediaQuery from "../useMediaQuery";
import AccountMenuHeader from "./AccountMenuHeader";
import CompetitionsSheet from "./CompetitionsSheet";
import { DESKTOP } from "./breakpoints";
import { STUDIO_PATH, readingListsPath, walletPath } from "./nav";
import { useSession } from "./useSession";

/**
 * The avatar and its menu (docs/design/web-design-system.md §11.3): a menu from 768 (288 wide, at the avatar's inline
 * end), a bottom sheet below. Profile row, قوائمي, المحفظة, استوديو الكتابة; المتصدرون and المسابقات below 1024 (the
 * desktop header has them); الإعدادات, مركز المساعدة; the theme choice while switching is on; تسجيل الخروج (no confirm,
 * not red). المسابقات opens a second sheet with the desktop menu's links. Renders nothing for a guest.
 *
 * The avatar's label adds the unread count below 1024, where the header has no bell (the old header's label).
 */
const AccountMenu = () => {
  const { t } = useTranslation();
  const { user, name, photo, unreadCount, signOut } = useSession();
  const desktop = useMediaQuery(DESKTOP);
  const themeSwitching = useTheme((state) => state.enabled);
  const [competitionsOpen, setCompetitionsOpen] = useState(false);

  if (!user) return null;

  const label =
    !desktop && unreadCount > 0
      ? t("ui.shell.account.triggerUnread", { count: unreadCount })
      : t("ui.shell.account.trigger");

  return (
    <>
      <Menu
        label={t("ui.shell.account.menu")}
        className="md:max-h-[min(85dvh,640px)] md:w-72"
        trigger={(props) => (
          <button
            type="button"
            aria-label={label}
            {...props}
            className="relative inline-flex size-12 shrink-0 items-center justify-center rounded-full state-layer lg:size-10"
          >
            <Avatar src={photo} name={name} size={32} decorative frame={user.frame} />
          </button>
        )}
      >
        <AccountMenuHeader userName={user.userName} name={name} photo={photo} badge={user.badge} frame={user.frame} />
        <MenuSeparator />
        <MenuItem icon={ListVideo} href={readingListsPath(user.userName)}>
          {t("ui.shell.account.lists")}
        </MenuItem>
        <MenuItem icon={Wallet} href={walletPath(user.userName)}>
          {t("ui.shell.account.wallet")}
        </MenuItem>
        <MenuItem icon={NotebookPen} href={STUDIO_PATH}>
          {t("ui.shell.studio")}
        </MenuItem>
        {!desktop && (
          <>
            <MenuItem icon={Trophy} href="/leaderboard">
              {t("ui.shell.nav.leaderboard")}
            </MenuItem>
            <MenuItem icon={Award} onSelect={() => setCompetitionsOpen(true)}>
              {t("ui.shell.nav.contests")}
            </MenuItem>
          </>
        )}
        <MenuItem icon={Settings} href="/settings">
          {t("ui.shell.account.settings")}
        </MenuItem>
        <MenuItem icon={CircleHelp} href="/help">
          {t("ui.shell.account.help")}
        </MenuItem>
        {themeSwitching && (
          <>
            <MenuSeparator />
            <ThemeControl variant="menu" />
          </>
        )}
        <MenuSeparator />
        <MenuItem icon={LogOut} mirror onSelect={signOut}>
          {t("ui.shell.account.signOut")}
        </MenuItem>
      </Menu>
      <CompetitionsSheet open={competitionsOpen} onClose={() => setCompetitionsOpen(false)} />
    </>
  );
};

export default AccountMenu;
