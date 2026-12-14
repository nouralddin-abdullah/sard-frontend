import { useId, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import FormAlert from "../../../components/auth/FormAlert";
import SignInAgainLink from "../../../components/auth/SignInAgainLink";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  USER_NAME_MAX,
  USER_NAME_MIN,
  USER_NAME_SYMBOLS,
  issueMessage,
  serverFieldErrors,
} from "../../../components/auth/account-rules";
import { useFocusFirstInvalid } from "../../../components/auth/useFocusFirstInvalid";
import { useUpdateMe } from "../../../hooks/user/useUpdateMe";
import Button from "../../../ui/Button";
import TextArea from "../../../ui/TextArea";
import TextField from "../../../ui/TextField";
import { errorMessage } from "../../../ui/error-message";
import ProfilePictures from "./ProfilePictures";
import SettingsSection from "./SettingsSection";
import { ISSUE_KIND, changedProfileFields, profileIssues, profileValues } from "./profile-form";

/**
 * «الملف الشخصي» in the settings (PATCH /api/User/update-me), the app's edit-profile screen: the pictures, the display
 * name, the user name, the bio and the links, with «حفظ التعديلات» (only what changed is sent) and «تراجع عن
 * التعديلات». The rules are checked on save, then as she fixes them; the API's refusals go under their fields (a user
 * name in use, an upload that failed), else in the banner (a 401 offers to sign in again). Saved, it says so and opens
 * her profile, as before; «عرض ملفي» at the card's top opens it at any time.
 */
const ProfileSection = ({ user, id }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const form = useRef(null);
  const linksId = useId();
  const linksHintId = useId();
  const update = useUpdateMe();
  const [values, setValues] = useState(() => profileValues(user));
  const [photo, setPhoto] = useState(null);
  const [banner, setBanner] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [serverErrors, setServerErrors] = useState({});
  useFocusFirstInvalid(form, attempt);

  const changed = changedProfileFields(values, user);
  const dirty = Object.keys(changed).length > 0 || Boolean(photo) || Boolean(banner);
  const issues = profileIssues(changed);
  const message = (field) =>
    serverErrors[field] ?? (submitted ? issueMessage(t, ISSUE_KIND[field], issues[field]) : undefined);

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (serverErrors[name]) setServerErrors(({ [name]: _gone, ...rest }) => rest);
    if (update.isError) update.reset();
  };

  const discard = () => {
    setValues(profileValues(user));
    setPhoto(null);
    setBanner(null);
    setSubmitted(false);
    setServerErrors({});
    update.reset();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (update.isPending) return;
    if (!dirty) {
      toast.info("لم يتم تغيير أي شيء");
      return;
    }
    setSubmitted(true);
    setServerErrors({});
    if (Object.keys(issues).length > 0) {
      setAttempt((count) => count + 1);
      return;
    }

    const data = new FormData();
    for (const [field, value] of Object.entries(changed)) data.append(field, value);
    if (photo) data.append("ProfilePhoto", photo);
    if (banner) data.append("ProfileBanner", banner);

    try {
      const result = await update.mutateAsync(data);
      toast.success(t("account.settings.profile.saved"));
      const userName = result?.profile?.userName || changed.userName || user.userName;
      navigate(`/profile/${encodeURIComponent(userName)}`);
    } catch (error) {
      const fields = serverFieldErrors(error.details, error.message);
      if (Object.keys(fields).length > 0) {
        setServerErrors(fields);
        setAttempt((count) => count + 1);
      }
    }
  };

  const bannerShown = update.isError && Object.keys(serverErrors).length === 0;

  return (
    <SettingsSection
      id={id}
      title={t("account.settings.profile.title")}
      description={t("account.settings.profile.note")}
      action={
        <Button
          variant="text"
          size="compact"
          href={`/profile/${encodeURIComponent(user.userName)}`}
          trailingIcon={ChevronRight}
          mirror
        >
          {t("account.settings.profile.view")}
        </Button>
      }
    >
      <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <ProfilePictures
          user={user}
          name={values.displayName || user.displayName || user.userName}
          photo={photo}
          banner={banner}
          onPhoto={(file) => {
            setPhoto(file);
            setServerErrors(({ profilePhoto: _gone, ...rest }) => rest);
          }}
          onBanner={(file) => {
            setBanner(file);
            setServerErrors(({ profileBanner: _gone, ...rest }) => rest);
          }}
          errors={serverErrors}
        />
        <TextField
          id="settings-display-name"
          name="displayName"
          label={t("auth.register.displayName")}
          value={values.displayName}
          onChange={change}
          error={message("displayName")}
          helper={t("account.register.displayNameHelper")}
          maxLength={DISPLAY_NAME_MAX}
          showCount
          autoComplete="name"
        />
        <TextField
          id="settings-user-name"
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
        />
        <TextArea
          id="settings-bio"
          name="userBio"
          label={t("account.settings.profile.bio")}
          value={values.userBio}
          onChange={change}
          error={message("userBio")}
          helper={t("account.settings.profile.bioHelper")}
          maxLength={BIO_MAX}
          showCount
          dir="auto"
        />

        <div role="group" aria-labelledby={linksId} aria-describedby={linksHintId} className="mt-2 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h3 id={linksId} className="text-title-sm text-on-surface">
              {t("account.settings.profile.links")}
            </h3>
            <p id={linksHintId} className="text-body-sm text-on-surface-variant">
              {t("account.settings.profile.linksHint")}
            </p>
          </div>
          <TextField
            id="settings-facebook"
            name="facebookUrl"
            type="url"
            label={t("account.settings.profile.facebook")}
            value={values.facebookUrl}
            onChange={change}
            error={message("facebookUrl")}
            autoComplete="url"
            spellCheck={false}
            dir="ltr"
          />
          <TextField
            id="settings-twitter"
            name="twitterUrl"
            type="url"
            label={t("account.settings.profile.twitter")}
            value={values.twitterUrl}
            onChange={change}
            error={message("twitterUrl")}
            autoComplete="url"
            spellCheck={false}
            dir="ltr"
          />
          <TextField
            id="settings-discord"
            name="discordUrl"
            label={t("account.settings.profile.discord")}
            value={values.discordUrl}
            onChange={change}
            error={message("discordUrl")}
            helper={t("account.settings.profile.discordHelper")}
            spellCheck={false}
            dir="ltr"
          />
        </div>

        {bannerShown && (
          <FormAlert action={update.error?.status === 401 && <SignInAgainLink path="/settings" />}>
            {errorMessage(update.error) ?? t("account.settings.profile.failed")}
          </FormAlert>
        )}

        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Button type="submit" loading={update.isPending} className="w-full sm:w-auto">
            {t("account.settings.profile.save")}
          </Button>
          {dirty && (
            <Button variant="text" onClick={discard} disabled={update.isPending} className="w-full sm:w-auto">
              {t("account.settings.profile.discard")}
            </Button>
          )}
        </div>
      </form>
    </SettingsSection>
  );
};

export default ProfileSection;
