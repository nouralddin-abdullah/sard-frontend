import { useId } from "react";
import { CircleAlert } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import Checkbox from "../../ui/Checkbox";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

/** A legal page, opened in a new tab so the form being filled in stays as it is. Bold on-surface (DS §12, auth). */
const LegalLink = ({ href, children }) => {
  const { t } = useTranslation();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="whitespace-nowrap font-bold text-on-surface underline-offset-4 hover:underline"
    >
      {children}
      <span className="sr-only"> {t("account.newTab")}</span>
    </a>
  );
};

/**
 * The 13+ confirmation (the app's TermsConsent): «عمري 13 عامًا أو أكثر، وأوافق على شروط الاستخدام وإرشادات المجتمع»
 * with the two pages linked, then the privacy policy's line. The wording is the owner's (sard-app's termsConsent, in
 * src/locale/ar as account.consent): don't reword it. `showError` once she tried to go on without it: the box turns
 * to the error colour and says why, under the row.
 */
const TermsConsent = ({ checked, onChange, showError = false, disabled = false, ref, className }) => {
  const { t } = useTranslation();
  const errorId = useId();
  const privacyId = useId();
  const invalid = showError && !checked;
  return (
    <div className={className}>
      <Checkbox
        ref={ref}
        multiline
        checked={checked}
        disabled={disabled}
        invalid={invalid}
        aria-describedby={cx(invalid && errorId, privacyId)}
        onChange={(event) => onChange(event.target.checked)}
        label={
          <Trans
            i18nKey="account.consent.sentence"
            components={{ terms: <LegalLink href="/terms" />, guidelines: <LegalLink href="/guidelines" /> }}
          />
        }
      />
      <div className="flex flex-col gap-1 ps-8 text-body-sm">
        {invalid && (
          <p id={errorId} className="flex items-start gap-1 text-error">
            <Icon icon={CircleAlert} size={16} className="mt-0.5" />
            <span>{t("account.consent.required")}</span>
          </p>
        )}
        <p id={privacyId} className="text-on-surface-variant">
          <Trans i18nKey="account.consent.privacy" components={{ privacy: <LegalLink href="/privacy" /> }} />
        </p>
      </div>
    </div>
  );
};

export default TermsConsent;
