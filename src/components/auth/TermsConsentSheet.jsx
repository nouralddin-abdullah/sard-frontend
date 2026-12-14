import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";
import TermsConsent from "./TermsConsent";

/**
 * Before Google, when nobody in this browser has confirmed the 13+ terms yet (the app's TermsConsentSheet): Google
 * creates a Sard account when its address has none, so it asks what the sign-up form asks. «متابعة» once the box is
 * checked; «ليس الآن» closes it. A bottom sheet on a phone, a small dialog from 768.
 */
const TermsConsentSheet = ({ open, onClose, onContinue }) => {
  const { t } = useTranslation();
  const [agreed, setAgreed] = useState(false);
  // Unchecked each time it opens (state reset while rendering, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setAgreed(false);
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("account.consent.sheetTitle")}
      size="sm"
      footer={
        <>
          <Button variant="text" onClick={onClose}>
            {t("account.consent.notNow")}
          </Button>
          <Button disabled={!agreed} onClick={onContinue}>
            {t("account.consent.continue")}
          </Button>
        </>
      }
    >
      <p className="text-body-md text-on-surface-variant">{t("account.consent.sheetMessage")}</p>
      <TermsConsent className="mt-3" checked={agreed} onChange={setAgreed} />
    </Sheet>
  );
};

export default TermsConsentSheet;
