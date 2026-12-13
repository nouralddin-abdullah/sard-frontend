import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Button from "../Button";
import Container from "../Container";
import LogoLink from "./LogoLink";

/**
 * The sign-in pages' header (docs/design/web-design-system.md §12): the logo, and «رجوع», which goes back to the page
 * the reader came from, or home.
 */
const AuthHeader = () => {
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
  );
};

export default AuthHeader;
