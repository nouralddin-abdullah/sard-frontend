import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import FormAlert from "../../../components/auth/FormAlert";
import SignInAgainLink from "../../../components/auth/SignInAgainLink";

/** The session ended while she worked here: what that means for what is on the page (`children`), and the way to sign in and back. */
const SignedOutAlert = ({ children }) => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  return (
    <FormAlert action={<SignInAgainLink path={`${pathname}${search}`} />}>
      {t("admin.badges.signedOut.title")} {children}
    </FormAlert>
  );
};

export default SignedOutAlert;
