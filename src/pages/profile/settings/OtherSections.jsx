import { ChevronRight, FileText, LifeBuoy, ShieldCheck, Trash2, UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import ThemeControl from "../../../ui/theme/ThemeControl";
import { useTheme } from "../../../ui/theme/useTheme";
import { LEGAL_PAGES } from "../../../utils/legal-pages";
import SettingsSection from "./SettingsSection";

/** «المظهر»: فاتح / داكن / تلقائي (ThemeControl). Not shown at all while theme switching is off (DS §2.2). */
export const AppearanceSection = ({ id }) => {
  const { t } = useTranslation();
  const enabled = useTheme((state) => state.enabled);
  if (!enabled) return null;
  return (
    <SettingsSection
      id={id}
      title={t("account.settings.appearance.title")}
      description={t("account.settings.appearance.description")}
    >
      <ThemeControl />
    </SettingsSection>
  );
};

const LEGAL_ICONS = { terms: FileText, guidelines: UsersRound, privacy: ShieldCheck };
// The app's order: the terms, the guidelines, the privacy policy.
const LEGAL_ORDER = ["terms", "guidelines", "privacy"];

/** One row that opens another page: an icon, the name, and a chevron (mirrored). */
const LinkRow = ({ href, icon, children }) => (
  <li>
    <Anchor
      href={href}
      className="flex min-h-14 items-center gap-3 px-4 text-body-lg text-on-surface state-layer lg:px-5"
    >
      <Icon icon={icon} size={20} className="text-on-surface-variant" />
      <span className="min-w-0 flex-1">{children}</span>
      <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
    </Anchor>
  </li>
);

/** «المساعدة والمعلومات»: the help centre and the three legal pages, as rows (the app's settings). */
export const HelpSection = ({ id }) => {
  const { t } = useTranslation();
  const legal = LEGAL_ORDER.map((key) => LEGAL_PAGES.find((page) => page.key === key)).filter(Boolean);
  return (
    <SettingsSection id={id} title={t("account.settings.help.title")}>
      <ul className="-mx-4 -mb-4 -mt-2 flex flex-col overflow-hidden rounded-b-card lg:-mx-5 lg:-mb-5">
        <LinkRow href="/help" icon={LifeBuoy}>
          {t("account.settings.help.center")}
        </LinkRow>
        {legal.map((page) => (
          <LinkRow key={page.key} href={page.path} icon={LEGAL_ICONS[page.key]}>
            {page.name}
          </LinkRow>
        ))}
      </ul>
    </SettingsSection>
  );
};

/** «حذف الحساب»: what it does is on its own page (/delete-account), which asks for the confirmation. */
export const DeleteAccountSection = ({ id }) => {
  const { t } = useTranslation();
  return (
    <SettingsSection
      id={id}
      title={t("account.settings.danger.title")}
      description={t("account.settings.danger.description")}
    >
      <Button variant="destructive" icon={Trash2} href="/delete-account" className="-ms-3">
        {t("account.settings.danger.open")}
      </Button>
    </SettingsSection>
  );
};
