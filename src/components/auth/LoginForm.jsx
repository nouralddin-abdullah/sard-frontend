import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLogin } from "../../hooks/auth/useLogin";
import useAuthStore from "../../store/authTokenStore";
import Button from "../../ui/Button";
import TextField from "../../ui/TextField";
import { errorMessage } from "../../ui/error-message";
import { rememberSignIn } from "../../utils/recent-sign-in";
import { takeReturnPath } from "../../utils/return-path";
import FormAlert from "./FormAlert";
import { useFocusFirstInvalid } from "./useFocusFirstInvalid";

const SUPPORT_EMAIL = "support@sardnovels.com";

/**
 * Sign in with an email or user name and a password (POST /api/identity/Login), as the app's login screen: the two
 * fields, «نسيت كلمة المرور؟» at the end, the API's refusal in a banner (a suspended account adds «مراسلة الدعم»), and
 * the primary «تسجيل الدخول». Empty fields are said under them after a submit. Once signed in, back to the page that
 * sent her here (utils/return-path), else home.
 */
export default function LoginForm() {
  const { t } = useTranslation();
  const { setToken } = useAuthStore();
  const navigate = useNavigate();
  const form = useRef(null);
  const login = useLogin();
  const [values, setValues] = useState({ loginCardinality: "", password: "" });
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useFocusFirstInvalid(form, attempt);

  const missing = {
    loginCardinality: !values.loginCardinality.trim(),
    password: !values.password,
  };
  const required = (field) => (submitted && missing[field] ? t("auth.validation.fieldRequired") : undefined);

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    // A wrong password is old news once she edits.
    if (login.isError) login.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (login.isPending) return;
    setSubmitted(true);
    if (missing.loginCardinality || missing.password) {
      setAttempt((count) => count + 1);
      return;
    }
    try {
      const token = await login.mutateAsync({
        loginCardinality: values.loginCardinality.trim(),
        password: values.password,
      });
      setToken(token);
      rememberSignIn(token);
      // A page that sent the reader to sign in (/delete-account, /settings…) gets them back.
      navigate(takeReturnPath() ?? "/", { replace: true });
    } catch {
      // Said by the banner.
    }
  };

  const suspended = login.error?.code === "AccountSuspended";

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField
        id="loginCardinality"
        name="loginCardinality"
        label={t("account.login.emailOrUsername")}
        value={values.loginCardinality}
        onChange={change}
        error={required("loginCardinality")}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        dir="ltr"
        enterKeyHint="next"
      />
      <div className="flex flex-col">
        <TextField
          id="password"
          name="password"
          type="password"
          label={t("auth.login.password")}
          value={values.password}
          onChange={change}
          error={required("password")}
          autoComplete="current-password"
          dir="ltr"
          enterKeyHint="go"
        />
        <Button variant="text" size="compact" href="/forgot-password" className="mt-1 self-end">
          {t("auth.login.forgotPassword")}
        </Button>
      </div>

      {login.isError && (
        <FormAlert
          action={
            suspended && (
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="relative text-label-lg underline underline-offset-4 hit-target"
              >
                {t("account.login.suspendedContact")}
              </a>
            )
          }
        >
          {errorMessage(login.error) ?? t("account.login.failed")}
        </FormAlert>
      )}

      <Button type="submit" fullWidth loading={login.isPending} className="mt-2">
        {t("auth.login.signIn")}
      </Button>
    </form>
  );
}
