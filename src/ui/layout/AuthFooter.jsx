import { useTranslation } from "react-i18next";
import Container from "../Container";
import LegalLinks from "./LegalLinks";

/** Under the sign-in pages (docs/design/web-design-system.md §12): the legal links and the copyright line. */
const AuthFooter = () => {
  const { t } = useTranslation();
  return (
    <footer data-shell="footer" className="pt-2 pb-6">
      <Container className="flex flex-col items-center gap-1 text-center">
        <LegalLinks />
        <p className="text-body-sm text-on-surface-variant">
          {t("ui.shell.footer.copyright", { year: new Date().getFullYear() })}
        </p>
      </Container>
    </footer>
  );
};

export default AuthFooter;
