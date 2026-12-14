import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import { googleSignInUrl } from "../../utils/google-sign-in";
import { rememberReturnPath } from "../../utils/return-path";
import GoogleMark from "./GoogleMark";
import TermsConsentSheet from "./TermsConsentSheet";
import { acceptTermsConsent, hasTermsConsent } from "./terms-consent";

/**
 * «المتابعة مع Google» (docs/design/web-design-system.md §12, auth): a full-width outlined button with Google's mark.
 * It sends the reader to Google's sign-in page (the authorization code flow; the API's callback signs them in and
 * redirects to /auth/success), with a spinner while the browser leaves.
 *
 * - returnTo: where the reader comes back to once signed in (utils/return-path), instead of the home page.
 * - selectAccount: Google asks which account to use, even when the browser is signed in to one (to confirm it's the
 *   reader before deleting the account or setting its first password).
 * - askConsent: Google may create the account, so the 13+ terms are confirmed first (TermsConsentSheet), once per
 *   browser; `consented` when the page's own box is checked already (the sign-up form), which counts as confirming.
 */
const GoogleAuthButton = ({
  label,
  returnTo,
  selectAccount = false,
  askConsent = false,
  consented = false,
  className,
}) => {
  const { t } = useTranslation();
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState(false);

  // Back from Google with the browser's back button, the page can come back from the cache as it was left.
  useEffect(() => {
    const shown = (event) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  const toGoogle = () => {
    if (returnTo) rememberReturnPath(returnTo);
    setLeaving(true);
    window.location.assign(googleSignInUrl({ selectAccount }));
  };

  const start = () => {
    if (!askConsent || hasTermsConsent()) {
      toGoogle();
    } else if (consented) {
      acceptTermsConsent();
      toGoogle();
    } else {
      setAsking(true);
    }
  };

  return (
    <>
      <Button variant="outlined" fullWidth icon={GoogleMark} loading={leaving} onClick={start} className={className}>
        {label ?? t("account.google")}
      </Button>
      {askConsent && (
        <TermsConsentSheet
          open={asking}
          onClose={() => setAsking(false)}
          onContinue={() => {
            acceptTermsConsent();
            setAsking(false);
            toGoogle();
          }}
        />
      )}
    </>
  );
};

export default GoogleAuthButton;
