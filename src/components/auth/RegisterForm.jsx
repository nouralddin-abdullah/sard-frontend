import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useRegister } from "../../hooks/auth/useRegister";
import useAuthStore from "../../store/authTokenStore";
import Button from "../../ui/Button";
import TextField from "../../ui/TextField";
import { errorMessage } from "../../ui/error-message";
import { rememberSignIn } from "../../utils/recent-sign-in";
import { takeReturnPath } from "../../utils/return-path";
import FormAlert from "./FormAlert";
import TermsConsent from "./TermsConsent";
import {
  DISPLAY_NAME_MAX,
  PASSWORD_MIN,
  USER_NAME_MAX,
  USER_NAME_MIN,
  USER_NAME_SYMBOLS,
  isTypingIssue,
  issueMessage,
  registerIssues,
  serverFieldErrors,
  userNameIssue,
} from "./account-rules";
import { acceptTermsConsent } from "./terms-consent";
import { useFocusFirstInvalid } from "./useFocusFirstInvalid";

const EMPTY = { displayName: "", userName: "", email: "", password: "", confirmPassword: "" };

/**
 * Create an account (POST /api/identity/Register), as the app's sign-up screen: display name, user name, email,
 * password and its confirmation, each with its rule under it, then the 13+ consent and «إنشاء الحساب». The checks run
 * on submit and then as she fixes them; the user name's character rule is said as she types (it surprises people).
 * The API's refusals go under their fields (a user name or email in use), else in the banner. The new account is
 * signed in at once; back to the page that sent her here (utils/return-path), else home. `consented` / `onConsent`
 * hold the 13+ box, which the page's Google button reads too.
 */
export default function RegisterForm({ consented, onConsent }) {
  const { t } = useTranslation();
  const { setToken } = useAuthStore();
  const navigate = useNavigate();
  const form = useRef(null);
  const consentBox = useRef(null);
  const register = useRegister();
  const [values, setValues] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The API's refusal, field by field, until she edits that field.
  const [serverErrors, setServerErrors] = useState({});
  useFocusFirstInvalid(form, attempt);

  const issues = registerIssues(values);
  const typedUserNameIssue = userNameIssue(values.userName);
  const message = (field, kind = field) => {
    if (serverErrors[field]) return serverErrors[field];
    if (submitted) return issueMessage(t, kind, issues[field]);
    // The user name's character rules as she types; its length waits for the submit.
    if (field === "userName" && isTypingIssue(typedUserNameIssue))
      return issueMessage(t, "userName", typedUserNameIssue);
    return undefined;
  };

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (serverErrors[name]) setServerErrors(({ [name]: _gone, ...rest }) => rest);
    if (register.isError) register.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (register.isPending) return;
    setSubmitted(true);
    setServerErrors({});
    if (Object.keys(issues).length > 0) {
      setAttempt((count) => count + 1);
      return;
    }
    if (!consented) {
      consentBox.current?.focus();
      return;
    }

    const formData = new FormData();
    formData.append("Username", values.userName.trim());
    formData.append("Email", values.email.trim());
    formData.append("DisplayName", values.displayName.trim());
    formData.append("Password", values.password);

    try {
      const token = await register.mutateAsync(formData);
      acceptTermsConsent();
      setToken(token);
      rememberSignIn(token);
      // A page that sent the guest here (the writer pages' «ابدأ الكتابة الآن») gets her back: utils/return-path.
      navigate(takeReturnPath() ?? "/", { replace: true });
      toast.success(t("account.register.created"));
    } catch (error) {
      const fields = serverFieldErrors(error.details, error.message);
      if (Object.keys(fields).length > 0) {
        setServerErrors(fields);
        setAttempt((count) => count + 1);
      }
    }
  };

  // The banner, unless every problem went under its field.
  const bannerShown = register.isError && Object.keys(serverErrors).length === 0;

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField
        id="displayName"
        name="displayName"
        label={t("auth.register.displayName")}
        value={values.displayName}
        onChange={change}
        error={message("displayName")}
        helper={t("account.register.displayNameHelper")}
        maxLength={DISPLAY_NAME_MAX}
        showCount
        autoComplete="name"
        enterKeyHint="next"
      />
      <TextField
        id="username"
        name="userName"
        label={t("auth.register.username")}
        value={values.userName}
        onChange={change}
        error={message("userName")}
        helper={t("account.register.userNameHelper", {
          min: USER_NAME_MIN,
          max: USER_NAME_MAX,
          symbols: USER_NAME_SYMBOLS,
        })}
        maxLength={USER_NAME_MAX}
        showCount
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        dir="ltr"
        enterKeyHint="next"
      />
      <TextField
        id="email"
        name="email"
        type="email"
        label={t("auth.register.email")}
        value={values.email}
        onChange={change}
        error={message("email")}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        dir="ltr"
        enterKeyHint="next"
      />
      <TextField
        id="password"
        name="password"
        type="password"
        label={t("auth.register.password")}
        value={values.password}
        onChange={change}
        error={message("password")}
        helper={t("account.register.passwordHelper", { min: PASSWORD_MIN })}
        autoComplete="new-password"
        dir="ltr"
        enterKeyHint="next"
      />
      <TextField
        id="confirmPassword"
        name="confirmPassword"
        type="password"
        label={t("auth.register.confirmPassword")}
        value={values.confirmPassword}
        onChange={change}
        error={message("confirmPassword")}
        autoComplete="new-password"
        dir="ltr"
        enterKeyHint="done"
      />

      <TermsConsent
        ref={consentBox}
        checked={consented}
        onChange={onConsent}
        showError={submitted}
        disabled={register.isPending}
      />

      {bannerShown && <FormAlert>{errorMessage(register.error) ?? t("account.register.failed")}</FormAlert>}

      <Button type="submit" fullWidth loading={register.isPending} className="mt-2">
        {t("account.register.submit")}
      </Button>
    </form>
  );
}
