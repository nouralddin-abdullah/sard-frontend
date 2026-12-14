import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import GoogleAuthButton from "../../../components/auth/GoogleAuthButton";
import SignInAgainLink from "../../../components/auth/SignInAgainLink";
import {
  PASSWORD_MIN,
  confirmationIssue,
  issueMessage,
  newPasswordIssue,
} from "../../../components/auth/account-rules";
import { useFocusFirstInvalid } from "../../../components/auth/useFocusFirstInvalid";
import { useSetPassword } from "../../../hooks/user/useSetPassword";
import { useUpdatePassword } from "../../../hooks/user/useUpdatePassword";
import useAuthStore from "../../../store/authTokenStore";
import Button from "../../../ui/Button";
import TextField from "../../../ui/TextField";
import { errorMessage } from "../../../ui/error-message";
import { signedInRecently } from "../../../utils/recent-sign-in";
import SettingsSection from "./SettingsSection";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

/** The new password twice, with the 8-character rule under the first: shared by the change and the first password. */
const NewPasswordFields = ({ values, onChange, issues, submitted, disabled }) => {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        id="settings-new-password"
        name="newPassword"
        type="password"
        label={t("account.settings.password.new")}
        value={values.newPassword}
        onChange={onChange}
        disabled={disabled}
        error={submitted ? issueMessage(t, "password", issues.newPassword) : undefined}
        helper={t("account.register.passwordHelper", { min: PASSWORD_MIN })}
        autoComplete="new-password"
        dir="ltr"
      />
      <TextField
        id="settings-confirm-password"
        name="confirmPassword"
        type="password"
        label={t("account.settings.password.confirm")}
        value={values.confirmPassword}
        onChange={onChange}
        disabled={disabled}
        error={submitted ? issueMessage(t, "confirmPassword", issues.confirmPassword) : undefined}
        autoComplete="new-password"
        dir="ltr"
      />
    </>
  );
};

/**
 * «تغيير كلمة المرور» (PATCH /api/User/update-password), the app's change-password screen: the current password, then
 * the new one twice. A wrong current password (PasswordMismatch) is said under its field, any other refusal in the
 * banner; done, the fields empty and a toast says so.
 */
const ChangePassword = ({ id }) => {
  const { t } = useTranslation();
  const form = useRef(null);
  const update = useUpdatePassword();
  const [values, setValues] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useFocusFirstInvalid(form, attempt);

  const issues = {
    currentPassword: values.currentPassword ? null : "empty",
    newPassword: newPasswordIssue(values.newPassword),
    confirmPassword: confirmationIssue(values.newPassword, values.confirmPassword),
  };
  const wrongCurrent = update.error?.code === "PasswordMismatch";

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (update.isError) update.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (update.isPending) return;
    setSubmitted(true);
    if (Object.values(issues).some(Boolean)) {
      setAttempt((count) => count + 1);
      return;
    }
    try {
      await update.mutateAsync({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      toast.success(t("account.settings.password.changed"));
      setValues(EMPTY);
      setSubmitted(false);
    } catch (error) {
      if (error.code === "PasswordMismatch") setAttempt((count) => count + 1);
    }
  };

  return (
    <SettingsSection
      id={id}
      title={t("account.settings.password.changeTitle")}
      description={t("account.settings.password.changeSubtitle")}
    >
      <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          id="settings-current-password"
          name="currentPassword"
          type="password"
          label={t("account.settings.password.current")}
          value={values.currentPassword}
          onChange={change}
          error={
            wrongCurrent
              ? errorMessage(update.error)
              : submitted
                ? issueMessage(t, "currentPassword", issues.currentPassword)
                : undefined
          }
          autoComplete="current-password"
          dir="ltr"
        />
        <NewPasswordFields values={values} onChange={change} issues={issues} submitted={submitted} />
        {update.isError && !wrongCurrent && (
          <FormAlert action={update.error?.status === 401 && <SignInAgainLink path="/settings" />}>
            {errorMessage(update.error) ?? t("account.settings.password.changeFailed")}
          </FormAlert>
        )}
        <div className="mt-2">
          <Button type="submit" loading={update.isPending} className="w-full sm:w-auto">
            {t("account.settings.password.change")}
          </Button>
        </div>
      </form>
    </SettingsSection>
  );
};

/**
 * «تعيين كلمة مرور» for an account made with Google (my-profile's hasPassword: false; POST /api/User/set-password, #53):
 * the new password twice. The API wants a sign-in from the last 10 minutes as the proof (the web has no Google ID token
 * to send): with an older one, or when the API asks for it (ReauthenticationRequired), the form waits behind «سجّل
 * الدخول بحساب Google», which comes back here; the emailed link (/forgot-password) stays the other way. Set, the
 * profile is read again and the card becomes «تغيير كلمة المرور»; PasswordAlreadySet does the same.
 */
const SetPassword = ({ id }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const form = useRef(null);
  const setPassword = useSetPassword();
  const [values, setValues] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The sign-in behind this session is too old for the API to take it as the proof.
  const [proofNeeded, setProofNeeded] = useState(() => !signedInRecently(token));
  const [proofMessage, setProofMessage] = useState(null);
  useFocusFirstInvalid(form, attempt);

  const issues = {
    newPassword: newPasswordIssue(values.newPassword),
    confirmPassword: confirmationIssue(values.newPassword, values.confirmPassword),
  };

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (setPassword.isError) setPassword.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (setPassword.isPending) return;
    setSubmitted(true);
    if (issues.newPassword || issues.confirmPassword) {
      setAttempt((count) => count + 1);
      return;
    }
    try {
      await setPassword.mutateAsync({ newPassword: values.newPassword });
      toast.success(t("account.settings.password.setDone"));
    } catch (error) {
      if (error.code === "ReauthenticationRequired" || error.code === "ReauthenticationFailed") {
        setProofMessage(errorMessage(error));
        setProofNeeded(true);
        setValues(EMPTY);
        setSubmitted(false);
      } else if (error.code === "PasswordAlreadySet") {
        toast.info(errorMessage(error) ?? t("account.settings.password.setFailed"));
        queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    }
  };

  const linkInstead = (
    <Button variant="text" size="compact" href="/forgot-password" className="-ms-3 self-start">
      {t("account.settings.password.useLink")}
    </Button>
  );

  return (
    <SettingsSection
      id={id}
      title={t("account.settings.password.setTitle")}
      description={t("account.settings.password.setSubtitle")}
    >
      {proofNeeded ? (
        <div className="flex flex-col gap-4">
          <p className="text-body-md text-on-surface">{proofMessage ?? t("account.settings.password.googleNeeded")}</p>
          <div className="flex flex-col gap-2 sm:max-w-sm">
            {/* askConsent: the picker may be given another Google account, and the API's callback makes an account for
                an address that has none, so the 13+ terms come first here too (once per browser). */}
            <GoogleAuthButton
              label={t("account.settings.password.googleButton")}
              returnTo="/settings"
              selectAccount
              askConsent
            />
            <p className="text-body-sm text-on-surface-variant">{t("account.settings.password.googleConfirm")}</p>
          </div>
          {linkInstead}
        </div>
      ) : (
        <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
          <NewPasswordFields values={values} onChange={change} issues={issues} submitted={submitted} />
          {setPassword.isError && setPassword.error?.code !== "PasswordAlreadySet" && (
            <FormAlert action={setPassword.error?.status === 401 && <SignInAgainLink path="/settings" />}>
              {errorMessage(setPassword.error) ?? t("account.settings.password.setFailed")}
            </FormAlert>
          )}
          <div className="mt-2">
            <Button type="submit" loading={setPassword.isPending} className="w-full sm:w-auto">
              {t("account.settings.password.set")}
            </Button>
          </div>
          {linkInstead}
        </form>
      )}
    </SettingsSection>
  );
};

/**
 * The password card: «تغيير كلمة المرور» for an account with a password, «تعيين كلمة مرور» for one made with Google
 * (hasPassword: false). A profile from an API without the field gets the change form, as before. Once a first password
 * is set the card turns into the change form, and focus goes to its heading (the button she pressed is gone).
 */
const PasswordSection = ({ user, id }) => {
  const hadPassword = useRef(user.hasPassword);
  useEffect(() => {
    if (hadPassword.current === false && user.hasPassword === true) {
      document.getElementById(id)?.querySelector("h2")?.focus();
    }
    hadPassword.current = user.hasPassword;
  }, [user.hasPassword, id]);

  return user.hasPassword === false ? <SetPassword id={id} /> : <ChangePassword id={id} />;
};

export default PasswordSection;
