import "../../locale/info";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, CircleHelp, Compass, House, Info, MapPinOff, NotebookPen, Smartphone } from "lucide-react";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import ChipRow from "../../ui/ChipRow";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import SearchField from "../../ui/SearchField";
import { ANDROID_BETA_NAME, ANDROID_BETA_PATH } from "../../utils/android-beta";
import { GENRES } from "../../utils/genreSections";
import { translateGenre } from "../../utils/translate-genre";

/** Whether this tab has a page of the site to go back to (React Router numbers its history entries). */
const canGoBack = () => {
  try {
    return Number(window.history.state?.idx) > 0;
  } catch {
    return false;
  }
};

/** Where people usually want to go: every genre as a link chip, and the site's main pages as link cards. */
const PopularLinks = () => {
  const { t } = useTranslation();
  const genresId = useId();
  const linksId = useId();
  const links = [
    { href: "/help", icon: CircleHelp, name: t("ui.shell.account.help") },
    { href: ANDROID_BETA_PATH, icon: Smartphone, name: ANDROID_BETA_NAME },
    { href: "/authorsbenefits", icon: NotebookPen, name: t("ui.shell.footer.authorsBenefits") },
    { href: "/about", icon: Info, name: t("ui.shell.footer.about") },
  ];
  return (
    <Container width="content" className="mt-12 flex flex-col gap-10 lg:mt-16">
      <section aria-labelledby={genresId}>
        <h2 id={genresId} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
          {t("home.genres.title")}
        </h2>
        <ChipRow label={t("home.genres.list")}>
          {GENRES.map((genre) => (
            <Chip key={genre.slug} href={`/genre/${genre.slug}`}>
              {translateGenre(genre.name)}
            </Chip>
          ))}
        </ChipRow>
      </section>
      <section aria-labelledby={linksId}>
        <h2 id={linksId} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
          {t("info.notFound.links")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {links.map((link) => (
            <li key={link.href}>
              <Anchor
                href={link.href}
                className="relative flex min-h-16 items-center gap-3 rounded-card bg-surface-container px-4 py-3 state-layer"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                  <Icon icon={link.icon} size={20} className="text-on-surface" />
                </span>
                <span className="min-w-0 flex-1 text-title-sm text-on-surface">{link.name}</span>
                <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
              </Anchor>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
};

/**
 * A page that isn't there (docs/design/page-inventory.md Phase 6A; the not-found view of docs/design/web-design-system.md
 * §11.12, at page scale): the icon circle, the page's one h1, what happened, then the ways on: a search field (a real
 * form to /search), home, Discover and back (only when this tab came from a page of the site). With `showLinks`, every
 * genre and the site's main pages under it. The caller sets the page's meta (noindex).
 *
 * The props of the old component are kept: title, message, showBackButton, showHomeButton, showSearchButton (the
 * search field and Discover), customAction; and `icon`, `showLinks`.
 */
const NotFoundPage = ({
  title,
  message,
  icon = MapPinOff,
  showBackButton = true,
  showHomeButton = true,
  showSearchButton = false,
  showLinks = false,
  customAction = null,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = showBackButton && canGoBack();

  return (
    <>
      <Container width="content" className="flex flex-col items-center pt-10 text-center lg:pt-16">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={icon} size={28} className="text-on-surface-variant" />
        </span>
        <h1 className="mt-5 text-headline-sm text-on-surface lg:text-headline-md">{title ?? t("info.notFound.title")}</h1>
        <p className="mt-2 max-w-text text-body-lg text-on-surface-variant">{message ?? t("info.notFound.message")}</p>
        {showSearchButton && <SearchField className="mt-6 w-full max-w-md" />}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {showHomeButton && (
            <Button href="/" icon={House}>
              {t("info.notFound.home")}
            </Button>
          )}
          {showSearchButton && (
            <Button href="/search" variant="tonal" icon={Compass}>
              {t("info.notFound.discover")}
            </Button>
          )}
          {customAction}
          {back && (
            // design-ok: back in this tab's history, an action and not a link to a page.
            <Button variant="text" icon={ArrowLeft} mirror onClick={() => navigate(-1)}>
              {t("info.notFound.back")}
            </Button>
          )}
        </div>
      </Container>
      {showLinks && <PopularLinks />}
    </>
  );
};

export default NotFoundPage;
