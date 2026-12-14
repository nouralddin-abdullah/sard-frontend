import { Fragment, useEffect, useRef, useState } from "react";
import { MailCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useForgotPassword } from "../../hooks/auth/useForgotPassword";
import Button from "../../ui/Button";
import TextField from "../../ui/TextField";
import { errorMessage } from "../../ui/error-message";
import AuthPanel from "./AuthPanel";
import AuthStatus from "./AuthStatus";
import FormAlert from "./FormAlert";
import { emailIssue, issueMessage } from "./account-rules";
import { useFocusFirstInvalid } from "./useFocusFirstInvalid";

const SUPPORT_EMAIL = "support@sardnovels.com";

/** An address, left to right, that may break after its «@» and before its dots only (never in a word). */
const BreakableEmail = ({ email }) => (
  <bdi dir="ltr">
    {email.split(/([@.])/).map((part, index) =>
      part === "@" ? (
        <Fragment key={index}>
          @<wbr />
        </Fragment>
      ) : part === "." ? (
        <Fragment key={index}>
          <wbr />.
        </Fragment>
      ) : (
        part
      )
    )}
  </bdi>
);

/**
 * «نسيت كلمة المرور؟» (POST /api/identity/forget-password), as the app's screen: the address of her account, then
 * «تحقق من بريدك», which says the link went to it if an account uses it (the API answers the same either way) and is
 * valid for a day, with «العودة لتسجيل الدخول», «استخدام بريد آخر» (back to the form, the address kept) and «مراسلة
 * الدعم». Accounts made with Google set their first password this way too.
 */
export default function ForgotPasswordForm() {
  const { t } = useTranslation();
  const form = useRef(null);
  const emailField = useRef(null);
  const forgot = useForgotPassword();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // «استخدام بريد آخر» brings the form back with the address in it, and focus there.
  const [backToForm, setBackToForm] = useState(0);
  useFocusFirstInvalid(form, attempt);
  useEffect(() => {
    if (backToForm) emailField.current?.focus();
  }, [backToForm]);

  const issue = emailIssue(email);

  const submit = async (event) => {
    event.preventDefault();
    if (forgot.isPending) return;
    setSubmitted(true);
    if (issue) {
      setAttempt((count) => count + 1);
      return;
    }
    try {
      await forgot.mutateAsync({ email: email.trim() });
      setSentTo(email.trim());
    } catch {
      // Said by the banner.
    }
  };

  if (sentTo) {
    return (
      <AuthPanel>
        <AuthStatus
          focus
          icon={MailCheck}
          title={t("account.forgot.sentTitle")}
          actions={
            <>
              <Button href="/login" fullWidth>
                {t("account.forgot.backToSignIn")}
              </Button>
              <Button
                variant="text"
                fullWidth
                onClick={() => {
                  forgot.reset();
                  setSubmitted(false);
                  setSentTo(null);
                  setBackToForm((count) => count + 1);
                }}
              >
                {t("account.forgot.useAnotherEmail")}
              </Button>
            </>
          }
        >
          <p className="text-body-lg font-bold text-on-surface">
            <BreakableEmail email={sentTo} />
          </p>
          <p>{t("account.forgot.sentMessage")}</p>
          <p className="text-body-sm">{t("account.forgot.spamHint")}</p>
          <p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="relative text-label-lg text-accent-text underline-offset-4 hover:underline hit-target"
            >
              {t("account.forgot.contactSupport")}
            </a>
          </p>
        </AuthStatus>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel
      title={t("account.forgot.title")}
      subtitle={t("account.forgot.subtitle")}
      footer={
        <Button variant="link" href="/login">
          {t("account.forgot.backToSignIn")}
        </Button>
      }
    >
      <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          ref={emailField}
          id="email"
          name="email"
          type="email"
          label={t("auth.register.email")}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (forgot.isError) forgot.reset();
          }}
          error={submitted ? issueMessage(t, "email", issue) : undefined}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          enterKeyHint="send"
        />
        {forgot.isError && <FormAlert>{errorMessage(forgot.error) ?? t("auth.forgotPassword.sendFailed")}</FormAlert>}
        <Button type="submit" fullWidth loading={forgot.isPending} className="mt-2">
          {t("account.forgot.submit")}
        </Button>
        <p className="text-center text-body-sm text-on-surface-variant">{t("account.forgot.googleNote")}</p>
      </form>
    </AuthPanel>
  );
}
