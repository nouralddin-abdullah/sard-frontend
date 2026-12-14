import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import { rememberReturnPath } from "../../utils/return-path";

/**
 * «تسجيل الدخول» under a refusal that says the session ended (a 401): to /login, which brings her back to `path`
 * (utils/return-path) once signed in. Sits in a FormAlert's action slot, in its colours.
 */
const SignInAgainLink = ({ path }) => {
  const { t } = useTranslation();
  return (
    <Anchor
      href="/login"
      onClick={() => rememberReturnPath(path)}
      className="relative text-label-lg underline underline-offset-4 hit-target"
    >
      {t("ui.shell.signInLong")}
    </Anchor>
  );
};

export default SignInAgainLink;
