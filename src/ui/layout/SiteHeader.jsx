import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { Bell, NotebookPen } from "lucide-react";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import Button from "../Button";
import Container from "../Container";
import IconButton from "../IconButton";
import useMediaQuery from "../useMediaQuery";
import AccountMenu from "./AccountMenu";
import CompetitionsMenu from "./CompetitionsMenu";
import HeaderSearch from "./HeaderSearch";
import LogoLink from "./LogoLink";
import NavIndicator from "./NavIndicator";
import ThemeMenu from "./ThemeMenu";
import { DESKTOP } from "./breakpoints";
import { HEADER_LINKS, LOGIN_PATH, REGISTER_PATH, STUDIO_PATH, isContests } from "./nav";
import useScrolled from "./useScrolled";
import { useIsAuthor, useSession } from "./useSession";

// A desktop nav link (§11.1); the colour is added per state.
const LINK = "relative inline-flex h-10 items-center rounded-full px-3 text-label-lg state-layer";
const linkColour = (current) => (current ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface");

/**
 * The site header of the standard layout (docs/design/web-design-system.md §11.1). Sticky, on `surface`, with a hairline
 * once the page scrolls under it.
 *
 * - Phone (<768), 56 tall: the logo at the start; at the end the studio's pen for authors and the avatar (account
 *   sheet), or for a guest the theme button (while switching is on) and «دخول».
 * - Tablet (768–1023): the same, with the search field in the middle.
 * - Desktop (≥1024), 64 tall: the logo and the links (الرئيسية, اكتشف, المكتبة, المتصدرون, المسابقات as a menu), the
 *   search, then «استوديو الكتابة» for every member (icon only below 1280), the bell with the unread dot and the avatar
 *   menu; a guest gets the theme button and «دخول» (from 1280 «تسجيل الدخول» and «إنشاء حساب»).
 *
 * Every destination is a real link. The logo is never a heading.
 */
const SiteHeader = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { user, loading, unreadCount } = useSession();
  const desktop = useMediaQuery(DESKTOP);
  const author = useIsAuthor(Boolean(user) && !desktop);
  const header = useRef(null);
  const sentinel = useRef(null);
  const scrolled = useScrolled(header, sentinel);

  const studio = t("ui.shell.studio");
  const bellLabel =
    unreadCount > 0 ? t("ui.shell.nav.notificationsUnread", { count: unreadCount }) : t("ui.shell.nav.notifications");

  let end;
  if (loading) {
    // A stored token is being checked: keep the avatar's place, so «دخول» doesn't flash.
    end = (
      <span className="inline-flex size-12 items-center justify-center lg:size-10">
        <span aria-hidden="true" className="size-8 rounded-full skeleton" />
      </span>
    );
  } else if (user && desktop) {
    end = (
      <>
        <span className="xl:hidden">
          <IconButton icon={NotebookPen} label={studio} href={STUDIO_PATH} />
        </span>
        <span className="hidden xl:flex">
          <Button variant="text" size="compact" icon={NotebookPen} href={STUDIO_PATH}>
            {studio}
          </Button>
        </span>
        <span className="relative inline-flex">
          <IconButton icon={Bell} label={bellLabel} href="/notifications" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute end-2 top-2 size-2 rounded-full bg-accent ring-2 ring-surface"
            />
          )}
        </span>
        <AccountMenu />
      </>
    );
  } else if (user) {
    end = (
      <>
        {author && <IconButton icon={NotebookPen} label={studio} href={STUDIO_PATH} />}
        <AccountMenu />
      </>
    );
  } else if (desktop) {
    // From 1280 both buttons; at 1024-1279 the links and the search leave room for one, «دخول» as on a phone (the
    // sign-in page links to registration).
    end = (
      <>
        <ThemeMenu />
        <span className="xl:hidden">
          <Button variant="tonal" size="compact" href={LOGIN_PATH}>
            {t("ui.shell.signIn")}
          </Button>
        </span>
        <span className="hidden gap-2 xl:flex">
          <Button variant="text" size="compact" href={LOGIN_PATH}>
            {t("ui.shell.signInLong")}
          </Button>
          <Button variant="primary" size="compact" href={REGISTER_PATH}>
            {t("ui.shell.register")}
          </Button>
        </span>
      </>
    );
  } else {
    end = (
      <>
        <ThemeMenu />
        <Button variant="tonal" size="compact" href={LOGIN_PATH}>
          {t("ui.shell.signIn")}
        </Button>
      </>
    );
  }

  return (
    <>
      <header
        ref={header}
        data-site-header=""
        data-shell="header"
        data-scrolled={scrolled ? "" : undefined}
        className={cx(
          "sticky top-0 z-30 bg-surface",
          // The hairline (§8): drawn by a pseudo-element, so the bar stays exactly 56 / 64 tall.
          "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-outline-variant after:opacity-0 after:transition-opacity after:duration-150 after:ease-out-cubic data-scrolled:after:opacity-100"
        )}
      >
        <Container className="flex h-14 items-center gap-2 lg:h-16 lg:gap-4">
          <LogoLink />
          <nav aria-label={t("ui.shell.mainNav")} className="hidden shrink-0 lg:block">
            <ul className="flex items-center gap-1">
              {HEADER_LINKS.map((link) => {
                const current = link.active(pathname);
                return (
                  <li key={link.key}>
                    <Anchor
                      href={link.href}
                      aria-current={current ? "page" : undefined}
                      className={cx(LINK, linkColour(current))}
                    >
                      {t(`ui.shell.nav.${link.key}`)}
                      {current && <NavIndicator />}
                    </Anchor>
                  </li>
                );
              })}
              <li>
                <CompetitionsMenu active={isContests(pathname)} linkClassName={LINK} />
              </li>
            </ul>
          </nav>
          {/* The search takes what the links and buttons leave, up to 400 (tablet), 240 (lg) or 360 (xl): it shrinks
              rather than running under them. */}
          <div className="hidden min-w-0 flex-1 justify-center md:flex lg:justify-end">
            <HeaderSearch className="w-full max-w-100 lg:max-w-60 xl:max-w-90" />
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-1 md:ms-0 lg:gap-2">{end}</div>
        </Container>
      </header>
      <div ref={sentinel} aria-hidden="true" />
    </>
  );
};

export default SiteHeader;
