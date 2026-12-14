import { useEffect, useRef, useState } from "react";
import { CircleCheck, Link2Off } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useResetPassword } from "../../hooks/auth/useResetPassword";
import Button from "../../ui/Button";
import TextField from "../../ui/TextField";
import { errorMessage } from "../../ui/error-message";
import AuthPanel from "./AuthPanel";
import AuthStatus from "./AuthStatus";
import FormAlert from "./FormAlert";
import { PASSWORD_MIN, confirmationIssue, issueMessage, newPasswordIssue } from "./account-rules";
import { useFocusFirstInvalid } from "./useFocusFirstInvalid";

// How long «تم تحديث كلمة المرور» stays before the sign-in page, as before.
const REDIRECT_MS = 3000;

/**
 * The emailed link's page, /change-password?UserId=…&token=… (POST /api/identity/reset-password), as the app's reset
 * screen: «كلمة مرور جديدة» twice (8 characters at least, the API's rule), then «تم تحديث كلمة المرور», which goes on
 * to the sign-in page after 3 seconds (or at once with «تسجيل الدخول»). A link without its UserId or token says «الرابط
 * غير صالح»; one the API refuses as expired or used (InvalidToken) says «انتهت صلاحية الرابط»; both offer a new link.
 */
export default function ChangePasswordForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userId = searchParams.get("UserId");
  const token = searchParams.get("token");
  const form = useRef(null);
  const reset = useResetPassword();
  const [values, setValues] = useState({ newPassword: "", confirmNewPassword: "" });
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState(false);
  useFocusFirstInvalid(form, attempt);

  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => navigate("/login"), REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [done, navigate]);

  const issues = {
    newPassword: newPasswordIssue(values.newPassword),
    confirmNewPassword: confirmationIssue(values.newPassword, values.confirmNewPassword),
  };

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (reset.isError) reset.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (reset.isPending) return;
    setSubmitted(true);
    if (issues.newPassword || issues.confirmNewPassword) {
      setAttempt((count) => count + 1);
      return;
    }
    try {
      await reset.mutateAsync({ userId, token, newPassword: values.newPassword });
      setDone(true);
    } catch {
      // Said below: an expired link gets its own page, anything else the banner.
    }
  };

  const newLink = (
    <Button href="/forgot-password" fullWidth>
      {t("auth.changePassword.requestNewLink")}
    </Button>
  );

  if (!userId || !token) {
    return (
      <AuthPanel>
        <AuthStatus icon={Link2Off} title={t("account.reset.invalidTitle")} actions={newLink}>
          <p>{t("account.reset.invalidMessage")}</p>
        </AuthStatus>
      </AuthPanel>
    );
  }

  if (reset.error?.code === "InvalidToken") {
    return (
      <AuthPanel>
        <AuthStatus focus icon={Link2Off} title={t("account.reset.expiredTitle")} actions={newLink}>
          <p>{t("account.reset.expiredMessage")}</p>
        </AuthStatus>
      </AuthPanel>
    );
  }

  if (done) {
    return (
      <AuthPanel>
        <AuthStatus
          focus
          role="status"
          icon={CircleCheck}
          title={t("account.reset.doneTitle")}
          actions={
            <Button href="/login" fullWidth>
              {t("auth.login.signIn")}
            </Button>
          }
        >
          <p>{t("account.reset.doneMessage")}</p>
          <p className="text-body-sm">{t("account.reset.redirecting")}</p>
        </AuthStatus>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel
      title={t("account.reset.title")}
      subtitle={t("account.reset.subtitle")}
      footer={
        <Button variant="link" href="/login">
          {t("auth.changePassword.backToLogin")}
        </Button>
      }
    >
      <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          id="newPassword"
          name="newPassword"
          type="password"
          label={t("auth.changePassword.newPassword")}
          value={values.newPassword}
          onChange={change}
          error={submitted ? issueMessage(t, "password", issues.newPassword) : undefined}
          helper={t("account.register.passwordHelper", { min: PASSWORD_MIN })}
          autoComplete="new-password"
          dir="ltr"
          enterKeyHint="next"
        />
        <TextField
          id="confirmNewPassword"
          name="confirmNewPassword"
          type="password"
          label={t("auth.changePassword.confirmNewPassword")}
          value={values.confirmNewPassword}
          onChange={change}
          error={submitted ? issueMessage(t, "confirmPassword", issues.confirmNewPassword) : undefined}
          autoComplete="new-password"
          dir="ltr"
          enterKeyHint="done"
        />
        {reset.isError && <FormAlert>{errorMessage(reset.error) ?? t("auth.changePassword.resetFailed")}</FormAlert>}
        <Button type="submit" fullWidth loading={reset.isPending} className="mt-2">
          {t("account.reset.submit")}
        </Button>
      </form>
    </AuthPanel>
  );
}
