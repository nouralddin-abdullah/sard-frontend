import { useTranslation } from "react-i18next";
import { ANDROID_BETA_NAME, ANDROID_BETA_PATH } from "../../utils/android-beta";
import { GENRES } from "../../utils/genreSections";
import { translateGenre } from "../../utils/translate-genre";
import Container from "../Container";
import ThemeControl from "../theme/ThemeControl";
import FooterLinks from "./FooterLinks";
import LegalLinks from "./LegalLinks";
import LogoLink from "./LogoLink";
import SocialLinks from "./SocialLinks";
import { STUDIO_PATH } from "./nav";
import { useCompetitionLinks } from "./useCompetitionLinks";

/**
 * The site footer of the standard layout, on phones too (docs/design/web-design-system.md §12, D13): crawlable links to
 * every genre, the complete novels («روايات مكتملة»), the about and Android pages, the leaderboard and help, the writers' pages, the competitions and their
 * rules, Sard's accounts («تابعنا», under the logo on a phone, across from it from sm), and the legal pages («الشروط
 * والسياسات»); the theme control (hidden while switching is off, so guests can choose too); the copyright line. On
 * surface-container-low, 64 below the page.
 */
const SiteFooter = () => {
  const { t } = useTranslation();
  const { competitions, rules } = useCompetitionLinks();

  const genres = GENRES.map((genre) => ({ key: genre.slug, href: `/genre/${genre.slug}`, name: translateGenre(genre.name) }));
  const sard = [
    { key: "completed", href: "/completed", name: t("ui.shell.footer.completed") },
    { key: "about", href: "/about", name: t("ui.shell.footer.about") },
    { key: "android", href: ANDROID_BETA_PATH, name: ANDROID_BETA_NAME },
    { key: "leaderboard", href: "/leaderboard", name: t("ui.shell.nav.leaderboard") },
    { key: "help", href: "/help", name: t("ui.shell.account.help") },
  ];
  const writers = [
    { key: "studio", href: STUDIO_PATH, name: t("ui.shell.studio") },
    { key: "benefits", href: "/authorsbenefits", name: t("ui.shell.footer.authorsBenefits") },
    { key: "earnings", href: "/earnings", name: t("ui.shell.footer.earnings") },
    { key: "wiki", href: "/metwekpeida", name: t("ui.shell.footer.wiki") },
  ];

  return (
    <footer data-shell="footer" className="mt-16 bg-surface-container-low">
      <Container className="flex flex-col gap-8 pt-8 pb-6 lg:pt-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-start">
            <LogoLink />
            <p className="text-body-md text-on-surface-variant">{t("ui.shell.footer.tagline")}</p>
          </div>
          <SocialLinks />
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-5 lg:gap-x-8">
          <FooterLinks
            title={t("ui.shell.footer.genres")}
            links={genres}
            columns="grid-cols-3 lg:grid-cols-2"
            className="col-span-2"
          />
          <FooterLinks title={t("ui.shell.footer.sard")} links={sard} />
          <FooterLinks title={t("ui.shell.footer.writers")} links={writers} />
          <FooterLinks
            title={t("ui.shell.nav.contests")}
            links={[...competitions, ...rules]}
            className="col-span-2 lg:col-span-1"
            columns="grid-cols-2 lg:grid-cols-1"
          />
        </div>
        <div className="flex flex-col items-center gap-4 lg:flex-row lg:justify-between">
          <LegalLinks />
          <ThemeControl />
          <p className="text-center text-body-sm text-on-surface-variant">{t("ui.shell.footer.copyright", { year: new Date().getFullYear() })}</p>
        </div>
      </Container>
    </footer>
  );
};

export default SiteFooter;
