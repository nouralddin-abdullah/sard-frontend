import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Button from "../Button";
import Container from "../Container";
import LegalLinks from "./LegalLinks";
import LogoLink from "./LogoLink";
import PageOutlet from "./PageOutlet";

/**
 * The sign-in pages' shell (docs/design/web-design-system.md §12): a minimal header (the logo, and «رجوع», which goes
 * back to the page the reader came from, or home), <main id="main"> with the form page, and the legal links with the
 * copyright line under it. No site footer and no bottom nav.
 */
const AuthLayout = ({ legacy = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // React Router counts this tab's entries (history.state.idx): back only if there is a page of ours to go back to.
  const back = (event) => {
    if ((window.history.state?.idx ?? 0) > 0) {
      event.preventDefault();
      navigate(-1);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col">
      <header data-shell="header" className="bg-surface">
        <Container className="flex h-14 items-center gap-2">
          <LogoLink />
          <div className="ms-auto">
            <Button variant="text" size="compact" icon={ArrowLeft} mirror href="/" onClick={back}>
              {t("ui.shell.back")}
            </Button>
          </div>
        </Container>
      </header>
      <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
        <PageOutlet />
      </main>
      <footer data-shell="footer" className="pt-2 pb-6">
        <Container className="flex flex-col items-center gap-1 text-center">
          <LegalLinks />
          <p className="text-body-sm text-on-surface-variant">{t("ui.shell.footer.copyright")}</p>
        </Container>
      </footer>
    </div>
  );
};

export default AuthLayout;
