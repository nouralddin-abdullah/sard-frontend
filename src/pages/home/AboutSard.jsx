import { useId } from "react";
import { BookMarked, ChevronRight, HandCoins, NotebookPen } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import Icon from "../../ui/Icon";
import SectionHeader from "../../ui/SectionHeader";

const LINKS = [
  { key: "earnings", href: "/earnings", icon: HandCoins },
  { key: "authors", href: "/authorsbenefits", icon: NotebookPen },
  { key: "wiki", href: "/metwekpeida", icon: BookMarked },
];

/**
 * «تعرّف على سرد»: the writers' pages the home has always linked to (earnings, writers' benefits, the novel wiki), as
 * whole-card links: an icon in a circle, the title and a line about it, and a chevron since each opens another page.
 */
const AboutSard = () => {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={t("home.about.title")} />
      <ul className="grid gap-3 md:gap-4 lg:grid-cols-3">
        {LINKS.map((link) => (
          <li key={link.key} className="min-w-0">
            <Anchor
              href={link.href}
              className="relative flex h-full items-center gap-3 rounded-card bg-surface-container p-4 state-layer lg:p-5"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                <Icon icon={link.icon} size={24} className="text-on-surface" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-title-sm text-on-surface">{t(`home.about.${link.key}.title`)}</span>
                <span className="text-body-sm text-on-surface-variant">{t(`home.about.${link.key}.text`)}</span>
              </span>
              <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
            </Anchor>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AboutSard;
