import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { Bell, Compass, House, LibraryBig } from "lucide-react";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import Icon from "../Icon";
import NavIndicator from "./NavIndicator";
import { BOTTOM_LINKS } from "./nav";
import { useSession } from "./useSession";

const ICONS = { home: House, discover: Compass, library: LibraryBig, notifications: Bell };

/**
 * The phone and tablet tab bar (docs/design/web-design-system.md §11.2), below 1024 on the standard layout only:
 * four equal icon-only links, as in the app (D3), each named by its aria-label. The current one is accent with the
 * 3×18 bar under the icon; the bell carries the accent unread dot (and its label the count). 64 tall plus the home
 * indicator's inset, a hairline on top. The page keeps room for it (StandardLayout).
 */
const BottomNav = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { unreadCount } = useSession();

  return (
    <nav
      data-bottom-nav=""
      aria-label={t("ui.shell.mainNav")}
      className="safe-inline fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="flex h-16">
        {BOTTOM_LINKS.map((link) => {
          const current = link.active(pathname);
          const unread = link.key === "notifications" && unreadCount > 0;
          const label = unread
            ? t("ui.shell.nav.notificationsUnread", { count: unreadCount })
            : t(`ui.shell.nav.${link.key}`);
          return (
            <li key={link.key} className="flex flex-1">
              <Anchor
                href={link.href}
                aria-label={label}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "relative flex flex-1 items-center justify-center transition-colors duration-200 ease-out-cubic focus-visible:-outline-offset-4",
                  current ? "text-accent" : "text-on-surface-variant"
                )}
              >
                <span className="relative inline-flex">
                  <Icon icon={ICONS[link.key]} size={26} />
                  {unread && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -end-0.5 size-2 rounded-full bg-accent ring-2 ring-surface"
                    />
                  )}
                </span>
                {/* The 26 icon ends 19 above the slot's bottom: the bar sits 6 under it. */}
                {current && <NavIndicator className="bottom-2.5" />}
              </Anchor>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default BottomNav;
