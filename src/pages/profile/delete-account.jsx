import "../../locale/account";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, EyeOff, LogIn, Trash2, TriangleAlert } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import AuthStatus from "../../components/auth/AuthStatus";
import FormAlert from "../../components/auth/FormAlert";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";
import { forgetTermsConsent } from "../../components/auth/terms-consent";
import { useFocusFirstInvalid } from "../../components/auth/useFocusFirstInvalid";
import { useFramesSwitch } from "../../hooks/app/useAppConfig";
import { useGetWalletBalance } from "../../hooks/wallet/useGetWalletBalance";
import { useAccountToDelete, useDeleteAccount } from "../../hooks/user/useDeleteAccount";
import useAuthStore from "../../store/authTokenStore";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import ConfirmDialog from "../../ui/ConfirmDialog";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import PageHeader from "../../ui/PageHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import TextField from "../../ui/TextField";
import { formatNumber } from "../../ui/format";
import { signedInRecently } from "../../utils/recent-sign-in";
import { rememberReturnPath } from "../../utils/return-path";
import { DELETE_ACCOUNT_NAME, pageBreadcrumbJsonLd } from "../../utils/seo";
import { isConfirmWord } from "./delete-account/confirm-word";

const PATH = "/delete-account";
const SUPPORT_EMAIL = "support@sardnovels.com";

/** One of «ما يُحذف», «ما يبقى دون اسمك», «ما تخسره»: a card with its h2 and the list (the worker shows the same texts). */
const InfoCard = ({ icon, title, items }) => {
  const headingId = useId();
  return (
    <Card as="section" aria-labelledby={headingId}>
      <h2 id={headingId} className="flex items-center gap-2 text-title-md text-on-surface lg:text-title-lg">
        <Icon icon={icon} size={20} className="text-on-surface-variant" />
        {title}
      </h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 ps-5 text-body-lg text-on-surface marker:text-on-surface-variant">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Card>
  );
};

/** Her account is being read: the account line and a field, in their shapes. */
const ConfirmSkeleton = ({ label }) => (
  <SkeletonRegion label={label} className="flex flex-col gap-4">
    <Skeleton variant="text" className="w-40 text-title-md" />
    <span className="flex items-center gap-3">
      <Skeleton variant="avatar" className="size-10" />
      <Skeleton variant="text" className="w-1/2 text-body-md" />
    </span>
    <Skeleton className="h-14 w-full rounded-input" />
    <Skeleton className="h-14 w-full rounded-input" />
  </SkeletonRegion>
);

/**
 * /delete-account (docs/design/page-inventory.md Phase 4; Google Play lists it): what deleting does, in max-w-text (the
 * same texts as the SEO worker's page, deleteAccount in src/locale/ar; the frames only while there are any), then the form in max-w-form: signed out, why to
 * sign in; signed in, the account being deleted (read fresh for this very token), what happens to her points, the
 * proof (her password, or for an account made with Google a sign-in from the last 10 minutes), the word «حذف», and
 * «حذف حسابي نهائياً», which asks once more in a ConfirmDialog before DELETE /api/User/me. The API's refusals are said
 * above the button; a wrong password stays here, an old Google sign-in asks for a new one, a 401 signs her out. Done,
 * the session ends here and the page says so. Its head tags are fixed (tests/seo-meta golden).
 */
const DeleteAccountPage = () => {
  const { t } = useTranslation();
  const frames = useFramesSwitch();
  const queryClient = useQueryClient();
  const { token, isAuthenticated, deleteToken } = useAuthStore();
  const { data: me, isLoading: loadingMe } = useAccountToDelete(isAuthenticated ? token : null);
  const signedIn = isAuthenticated && Boolean(me?.id);
  const { data: wallet } = useGetWalletBalance(signedIn);
  const { mutateAsync: deleteAccount, isPending: deleting } = useDeleteAccount();
  const form = useRef(null);
  const actionId = useId();

  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState(null);
  // The API said the Google sign-in behind the token isn't recent enough (the reader waited too long).
  const [googleExpired, setGoogleExpired] = useState(false);
  const [deleted, setDeleted] = useState(false);
  useFocusFirstInvalid(form, attempt);

  // An API without the field asks for the password, as it always did.
  const hasPassword = me?.hasPassword !== false;
  const googleConfirmed = !hasPassword && !googleExpired && signedInRecently(token);
  const canConfirm = hasPassword || googleConfirmed;
  const issues = {
    password: hasPassword && !password,
    word: !isConfirmWord(typed, t("deleteAccount.confirm.word")),
  };
  const balance = Number(wallet?.currentBalance);

  const signOutHere = () => {
    deleteToken();
    forgetTermsConsent();
    queryClient.clear();
  };

  // «حذف حسابي نهائياً»: the fields first, then the confirmation.
  const ask = (event) => {
    event.preventDefault();
    if (!canConfirm || deleting) return;
    setSubmitted(true);
    if (issues.password || issues.word) {
      setAttempt((count) => count + 1);
      return;
    }
    setError(null);
    setConfirmOpen(true);
  };

  const confirm = async () => {
    try {
      await deleteAccount({ token, password: hasPassword ? password : undefined });
      setConfirmOpen(false);
      // The API refuses this session's token from now on.
      signOutHere();
      setDeleted(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setConfirmOpen(false);
      if (err.status === 401) {
        signOutHere();
      } else if (err.code === "ReauthenticationRequired" && !hasPassword) {
        setGoogleExpired(true);
      }
      setError(err.message);
    }
  };

  const meta = (
    <PageMeta
      title={t("deleteAccount.metaTitle")}
      description={t("deleteAccount.metaDescription")}
      path={PATH}
      jsonLd={pageBreadcrumbJsonLd(DELETE_ACCOUNT_NAME, PATH)}
    />
  );

  if (deleted) {
    return (
      <>
        {meta}
        <Container width="text" className="pt-6 lg:pt-8">
          <div role="status" className="mx-auto max-w-96 py-10">
            <AuthStatus
              focus
              icon={CircleCheck}
              title={t("deleteAccount.done.title")}
              actions={
                <Button href="/" fullWidth>
                  {t("deleteAccount.done.home")}
                </Button>
              }
            >
              <p className="text-body-lg">{t("deleteAccount.done.text")}</p>
            </AuthStatus>
          </div>
        </Container>
      </>
    );
  }

  let action;
  if (isAuthenticated && loadingMe) {
    action = <ConfirmSkeleton label={t("deleteAccount.confirm.loading")} />;
  } else if (!signedIn) {
    action = (
      <div className="flex flex-col items-start gap-3">
        <h2 id={actionId} className="text-title-md text-on-surface lg:text-title-lg">
          {t("deleteAccount.signedOut.title")}
        </h2>
        <p className="text-body-lg text-on-surface-variant">
          {isAuthenticated ? t("deleteAccount.confirm.sessionEnded") : t("deleteAccount.signedOut.text")}
        </p>
        {/* A deletion refused with 401 signed this browser out: the reason stays, above the way back in. */}
        {error && <FormAlert className="w-full">{error}</FormAlert>}
        <Button
          href="/login"
          icon={LogIn}
          mirror
          onClick={() => rememberReturnPath(PATH)}
          className="mt-1 w-full sm:w-auto"
        >
          {t("deleteAccount.signedOut.signIn")}
        </Button>
      </div>
    );
  } else {
    const name = me.displayName || me.userName;
    action = (
      <form ref={form} onSubmit={ask} noValidate className="flex flex-col gap-4">
        <h2 id={actionId} className="text-title-md text-on-surface lg:text-title-lg">
          {t("deleteAccount.confirm.title")}
        </h2>

        <div className="flex flex-col gap-2">
          <p className="text-body-md text-on-surface-variant">{t("deleteAccount.confirm.account")}</p>
          <p className="flex items-center gap-3">
            <Avatar src={me.profilePhoto} name={name} size={40} decorative frame={me.frame} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-title-sm text-on-surface">{me.displayName}</span>
              <span className="truncate text-body-sm text-on-surface-variant">
                <bdi dir="ltr">@{me.userName}</bdi>
              </span>
            </span>
          </p>
        </div>

        <p className="flex items-start gap-2 rounded-input bg-surface-container-high p-3 text-body-md text-on-surface">
          <Icon icon={TriangleAlert} size={20} className="mt-0.5 text-on-surface-variant" />
          <span>
            {balance > 0
              ? t("deleteAccount.confirm.balance", { points: formatNumber(balance) })
              : t("deleteAccount.confirm.balanceUnknown")}
          </span>
        </p>

        {hasPassword ? (
          <TextField
            id="delete-account-password"
            type="password"
            label={t("deleteAccount.confirm.password")}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            error={submitted && issues.password ? t("account.delete.passwordEmpty") : undefined}
            autoComplete="current-password"
            dir="ltr"
          />
        ) : googleConfirmed ? (
          <p className="text-body-md text-on-surface">{t("deleteAccount.confirm.googleRecent")}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-body-md text-on-surface">{t("deleteAccount.confirm.googleNeeded")}</p>
            <div className="sm:max-w-sm">
              {/* askConsent: the picker may be given another Google account, and the API's callback makes an account
                  for an address that has none, so the 13+ terms come first here too (once per browser). */}
              <GoogleAuthButton
                label={t("deleteAccount.confirm.googleButton")}
                returnTo={PATH}
                selectAccount
                askConsent
              />
            </div>
          </div>
        )}

        {canConfirm && (
          <TextField
            id="delete-account-word"
            label={t("deleteAccount.confirm.typeWord")}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            error={submitted && issues.word ? t("account.delete.wordMismatch") : undefined}
            autoComplete="off"
          />
        )}

        {error && <FormAlert>{error}</FormAlert>}

        {canConfirm && (
          <div>
            <Button type="submit" variant="destructive" icon={Trash2} loading={deleting} className="-ms-3">
              {t("deleteAccount.confirm.submit")}
            </Button>
          </div>
        )}
      </form>
    );
  }

  return (
    <>
      {meta}
      <Container width="text" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
        <PageHeader title={t("deleteAccount.title")} description={t("deleteAccount.intro")} />

        <div className="flex flex-col gap-4">
          <InfoCard
            icon={Trash2}
            title={t("deleteAccount.deleted.title")}
            items={t("deleteAccount.deleted.items", { returnObjects: true })}
          />
          <InfoCard
            icon={EyeOff}
            title={t("deleteAccount.anonymized.title")}
            items={t("deleteAccount.anonymized.items", { returnObjects: true })}
          />
          <InfoCard
            icon={TriangleAlert}
            title={t("deleteAccount.lost.title")}
            items={[...t("deleteAccount.lost.items", { returnObjects: true }), ...(frames.on ? [t("deleteAccount.lost.frames")] : [])]}
          />
        </div>

        <div className="flex w-full max-w-form flex-col gap-4">
          <Card as="section" aria-labelledby={actionId}>
            {action}
          </Card>
          <p className="text-body-sm text-on-surface-variant">
            <Trans
              i18nKey="deleteAccount.support"
              components={{
                mail: <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className="text-accent-text hover:underline" />,
              }}
            />
          </p>
        </div>
      </Container>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirm}
        destructive
        loading={deleting}
        title={t("account.delete.confirmTitle")}
        message={t("account.delete.confirmMessage")}
        confirmLabel={t("account.delete.confirmAction")}
      />
    </>
  );
};

export default DeleteAccountPage;
