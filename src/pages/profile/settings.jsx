import "../../locale/account";
import "../../locale/frames";
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import BlockedUsers from "../../components/profile/BlockedUsers";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useMyProfile } from "../../hooks/user/useMyProfile";
import useAuthStore from "../../store/authTokenStore";
import Container from "../../ui/Container";
import ErrorState from "../../ui/ErrorState";
import PageHeader from "../../ui/PageHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";
import { useTheme } from "../../ui/theme/useTheme";
import { AppearanceSection, DeleteAccountSection, HelpSection } from "./settings/OtherSections";
import PasswordSection from "./settings/PasswordSection";
import ProfileSection from "./settings/ProfileSection";
import SectionNav from "./settings/SectionNav";
import SettingsSection from "./settings/SettingsSection";

/** The page's shape while her profile loads: the profile card's pictures and fields, then a second card. */
const SettingsSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-6">
    <span className="flex flex-col gap-4 rounded-card bg-surface-container p-4 lg:p-5">
      <Skeleton variant="text" className="w-32 text-title-md lg:text-title-lg" />
      <Skeleton className="aspect-[3/1] w-full" />
      <Skeleton variant="avatar" className="-mt-14 ms-4 size-24" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-input" />
      ))}
    </span>
    <span className="flex flex-col gap-4 rounded-card bg-surface-container p-4 lg:p-5">
      <Skeleton variant="text" className="w-40 text-title-md lg:text-title-lg" />
      <Skeleton className="h-14 w-full rounded-input" />
    </span>
  </SkeletonRegion>
);

const SECTIONS = [
  { id: "profile", key: "account.settings.profile.title" },
  { id: "appearance", key: "account.settings.appearance.title", themed: true },
  { id: "password", key: null },
  { id: "blocked", key: "account.settings.blocked.title" },
  { id: "help", key: "account.settings.help.title" },
  { id: "delete", key: "account.settings.danger.title" },
];

/**
 * The member's settings (docs/design/page-inventory.md Phase 4): the h1 «الإعدادات», then a card per section: the
 * profile (pictures, names, bio, links, «عرض ملفي»), «المظهر» (only while theme switching is on), the password (change
 * it, or set a first one for an account made with Google), the blocked members, help and the legal pages, and «حذف
 * الحساب» (its own page). From 1024 a list of the sections stays beside them, marking the one being read. Her profile
 * is read with its status (useMyProfile): a skeleton while it loads, the error with a retry if it failed, and when the
 * session has ended (401) `onSessionEnded`, which signs this browser out and asks her to sign in again.
 */
const SettingsForm = ({ onSessionEnded }) => {
  const { t } = useTranslation();
  const token = useAuthStore((state) => state.token);
  const me = useMyProfile(token);
  const themed = useTheme((state) => state.enabled);
  const user = me.data?.userName ? me.data : null;
  const ended = me.error?.status === 401;

  useEffect(() => {
    if (ended) onSessionEnded();
  }, [ended, onSessionEnded]);

  let body;
  if (me.isPending || ended) body = <SettingsSkeleton />;
  else if (!user) {
    body = (
      <ErrorState
        error={me.error}
        message={t("account.settings.loadFailed")}
        onRetry={() => me.refetch()}
        retrying={me.isFetching}
      />
    );
  } else {
    const passwordTitle =
      user.hasPassword === false ? t("account.settings.password.setTitle") : t("account.settings.password.changeTitle");
    const sections = SECTIONS.filter((section) => !section.themed || themed).map((section) => ({
      id: section.id,
      title: section.key ? t(section.key) : passwordTitle,
    }));
    body = (
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <SectionNav sections={sections} />
        <div className="flex min-w-0 flex-col gap-6">
          {/* A new account (or another one in this tab) starts from its own profile. */}
          <ProfileSection key={user.id} id="profile" user={user} />
          <AppearanceSection id="appearance" />
          <PasswordSection id="password" user={user} />
          <SettingsSection
            id="blocked"
            title={t("account.settings.blocked.title")}
            description={t("account.settings.blocked.intro")}
          >
            <BlockedUsers />
          </SettingsSection>
          <HelpSection id="help" />
          <DeleteAccountSection id="delete" />
        </div>
      </div>
    );
  }

  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:gap-8 lg:pt-8">
      <PageHeader title={t("ui.shell.account.settings")} />
      {body}
    </Container>
  );
};

// A guest has nothing to set: the sign-in state, instead of a spinner that never ends (the member query never runs
// without a token). A session that ended (my-profile answered 401) is signed out here (the stale cookie removed, the
// shell's cached profile reset) and gets the same state, saying so. Never a search result: its own title and noindex
// (D10; public/_headers sends the same).
const SettingsPage = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const deleteToken = useAuthStore((state) => state.deleteToken);
  const [sessionEnded, setSessionEnded] = useState(false);
  const endSession = useCallback(() => {
    deleteToken();
    // This page's own read of the profile goes (it would only ask again with the refused token); the shell's starts
    // over without a token, so the header shows a guest.
    queryClient.removeQueries({ queryKey: ["me", "settings"] });
    queryClient.resetQueries({ queryKey: ["me"], exact: true });
    setSessionEnded(true);
  }, [deleteToken, queryClient]);

  return (
    <>
      <PageMeta title={t("account.settings.metaTitle")} robots="noindex" />
      {Cookies.get(TOKEN_KEY) && !sessionEnded ? (
        <SettingsForm onSessionEnded={endSession} />
      ) : (
        <GuestEmptyState
          path="/settings"
          icon={Settings}
          title={t("ui.shell.account.settings")}
          message={sessionEnded ? t("account.settings.sessionEnded") : t("ui.shell.guest.settings.message")}
          description={t("ui.shell.guest.settings.description")}
        />
      )}
    </>
  );
};

export default SettingsPage;
