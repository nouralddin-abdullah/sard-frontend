import { Settings } from "lucide-react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import BlockedUsers from "../../components/profile/BlockedUsers";
import PageMeta from "../../components/common/PageMeta";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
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
 * profile (pictures, names, bio, links), «المظهر» (only while theme switching is on), the password (change it, or
 * set a first one for an account made with Google), the blocked members, help and the legal pages, and «حذف الحساب»
 * (its own page). From 1024 a list of the sections stays beside them. A skeleton while her profile loads, the error
 * with a retry if it can't, and the sign-in state for a guest (no member request is made then).
 */
const SettingsForm = () => {
  const { t } = useTranslation();
  const me = useGetLoggedInUser();
  const themed = useTheme((state) => state.enabled);
  const user = me.data?.userName ? me.data : null;

  let body;
  if (me.isPending) body = <SettingsSkeleton />;
  else if (!user) {
    // useGetLoggedInUser answers nothing (or the error's body) when my-profile fails.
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
    body = (
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <nav aria-label={t("account.settings.sections")} className="hidden self-start lg:sticky lg:top-24 lg:block">
          <ul className="flex flex-col gap-1">
            {SECTIONS.filter((section) => !section.themed || themed).map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex min-h-10 items-center rounded-full px-4 text-label-lg text-on-surface-variant state-layer hover:text-on-surface"
                >
                  {section.key ? t(section.key) : passwordTitle}
                </a>
              </li>
            ))}
          </ul>
        </nav>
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
// without a token). Never a search result: its own title and noindex (D10; public/_headers sends the same).
const SettingsPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title={t("account.settings.metaTitle")} robots="noindex" />
      {Cookies.get(TOKEN_KEY) ? (
        <SettingsForm />
      ) : (
        <GuestEmptyState
          path="/settings"
          icon={Settings}
          title={t("ui.shell.account.settings")}
          message={t("ui.shell.guest.settings.message")}
          description={t("ui.shell.guest.settings.description")}
        />
      )}
    </>
  );
};

export default SettingsPage;
