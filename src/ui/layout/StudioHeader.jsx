import { useTranslation } from "react-i18next";
import { House } from "lucide-react";
import Anchor from "../Anchor";
import Button from "../Button";
import Container from "../Container";
import IconButton from "../IconButton";
import AccountMenu from "./AccountMenu";
import LogoLink from "./LogoLink";
import { LOGIN_PATH, STUDIO_PATH } from "./nav";
import { useSession } from "./useSession";

/**
 * The writer studio's header (docs/design/web-design-system.md §12): the logo, «استوديو الكتابة» (the dashboard), then
 * «العودة إلى سرد» and the avatar menu. It scrolls with the page rather than sticking, so the editor's own sticky
 * toolbar keeps the top of the screen. No bottom nav in the studio.
 */
const StudioHeader = () => {
  const { t } = useTranslation();
  const { user, loading } = useSession();
  const back = t("ui.shell.backToSard");

  return (
    <header data-shell="header" className="bg-surface">
      <Container className="flex h-14 items-center gap-2 lg:h-16">
        <LogoLink />
        <span aria-hidden="true" className="h-5 w-px bg-outline-variant" />
        <Anchor
          href={STUDIO_PATH}
          className="inline-flex h-12 min-w-0 items-center rounded-badge px-2 text-title-sm text-on-surface"
        >
          <span className="truncate">{t("ui.shell.studio")}</span>
        </Anchor>
        <div className="ms-auto flex shrink-0 items-center gap-1 lg:gap-2">
          <span className="sm:hidden">
            <IconButton icon={House} label={back} href="/" />
          </span>
          <span className="hidden sm:flex">
            <Button variant="text" size="compact" icon={House} href="/">
              {back}
            </Button>
          </span>
          {loading ? (
            <span className="inline-flex size-12 items-center justify-center lg:size-10">
              <span aria-hidden="true" className="size-8 rounded-full skeleton" />
            </span>
          ) : user ? (
            <AccountMenu />
          ) : (
            <Button variant="tonal" size="compact" href={LOGIN_PATH}>
              {t("ui.shell.signIn")}
            </Button>
          )}
        </div>
      </Container>
    </header>
  );
};

export default StudioHeader;
