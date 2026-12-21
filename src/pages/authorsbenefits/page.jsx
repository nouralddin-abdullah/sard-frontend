import {
  BellRing,
  BookMarked,
  ChevronRight,
  Gift,
  MessageSquareText,
  Monitor,
  MonitorSmartphone,
  NotebookPen,
  ShieldCheck,
  Smartphone,
  Star,
  Wallet,
  WifiOff,
  Zap,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import {
  CLOSING,
  EARNING,
  FAQ,
  FAQ_TITLE,
  FEATURES,
  HERO,
  META,
  PATH,
  RIGHTS,
  STEPS,
  STUDIO,
} from "../../content/authors-benefits-page";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import Icon from "../../ui/Icon";
import CheckList from "../writers/CheckList";
import ClosingCta from "../writers/ClosingCta";
import FaqSection from "../writers/FaqSection";
import FeatureCard from "../writers/FeatureCard";
import StepList from "../writers/StepList";
import WriterCta from "../writers/WriterCta";
import WriterHero from "../writers/WriterHero";
import WriterSection from "../writers/WriterSection";
import { writerPageJsonLd } from "../writers/faq";
import ChapterMock from "../writers/mocks/ChapterMock";
import MockFrame from "../writers/mocks/MockFrame";
import StudioMock from "../writers/mocks/StudioMock";

/** The icons the copy names (src/content/authors-benefits-page.js). */
const ICONS = {
  BellRing,
  BookMarked,
  Gift,
  MessageSquareText,
  Monitor,
  MonitorSmartphone,
  Smartphone,
  Star,
  Wallet,
  WifiOff,
  Zap,
};

/**
 * «مميزات الكتّاب» (docs/design/page-inventory.md Phase 6B): why an Arabic writer should start on Sard today, in the
 * order a writer decides: the promise and «ابدأ الكتابة الآن», what Sard gives her novel, how to start, the studio on
 * the web and in the app, how she earns, what she keeps, her questions, and the call again. The whole copy is
 * src/content/authors-benefits-page.js, which the SEO worker's page for crawlers shows too; every claim in it is the
 * product as it is (it says where each was checked). Static: no request but the shell's own.
 */
const AuthorsBenefitsPage = () => (
  <>
    <PageMeta
      title={META.title}
      description={META.description}
      path={PATH}
      jsonLd={writerPageJsonLd({ path: PATH, name: HERO.label, faq: FAQ })}
    />
    <div className="flex flex-col gap-14 lg:gap-20">
      <WriterHero
        id="authors-title"
        icon={NotebookPen}
        label={HERO.label}
        title={HERO.title}
        lead={HERO.lead}
        cta={<WriterCta secondary={HERO.secondary} />}
        illustration={<ChapterMock />}
      />

      <WriterSection id="why" title={FEATURES.title} lead={FEATURES.lead}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {FEATURES.items.map((feature) => (
            <FeatureCard key={feature.title} icon={ICONS[feature.icon]} title={feature.title} text={feature.text} />
          ))}
        </ul>
      </WriterSection>

      <WriterSection id="start" title={STEPS.title}>
        <StepList steps={STEPS.items} />
      </WriterSection>

      <WriterSection id="studio" title={STUDIO.title} lead={STUDIO.lead}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-16">
          <div className="flex min-w-0 flex-col items-start gap-4">
            <ul className="grid w-full gap-3 md:grid-cols-2 lg:grid-cols-1 lg:gap-4">
              {STUDIO.places.map((place) => (
                <Card as="li" key={place.title} className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                      <Icon icon={ICONS[place.icon]} size={24} className="text-on-surface" />
                    </span>
                    <h3 className="text-title-md text-on-surface">{place.title}</h3>
                  </div>
                  <CheckList items={place.items} />
                </Card>
              ))}
            </ul>
            <Button href={STUDIO.link.href} variant="tonal" icon={Smartphone}>
              {STUDIO.link.label}
            </Button>
          </div>
          <MockFrame caption={STUDIO.caption}>
            <StudioMock />
          </MockFrame>
        </div>
      </WriterSection>

      <WriterSection id="earning" title={EARNING.title} lead={EARNING.lead}>
        <ul className="grid gap-3 md:grid-cols-3 lg:gap-4">
          {EARNING.items.map((item) => (
            <FeatureCard key={item.title} icon={ICONS[item.icon]} title={item.title} text={item.text} />
          ))}
        </ul>
        <Button href={EARNING.link.href} variant="text" trailingIcon={ChevronRight} mirror className="-ms-3 mt-3">
          {EARNING.link.label}
        </Button>
      </WriterSection>

      <WriterSection id="rights" title={RIGHTS.title} lead={RIGHTS.lead}>
        <Card padded={false} className="flex flex-col gap-5 p-4 md:flex-row md:items-start md:gap-6 lg:p-6">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
            <Icon icon={ShieldCheck} size={28} className="text-on-surface" />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-4">
            <CheckList items={RIGHTS.items} />
            <Button href={RIGHTS.link.href} variant="text" trailingIcon={ChevronRight} mirror className="-ms-3">
              {RIGHTS.link.label}
            </Button>
          </div>
        </Card>
      </WriterSection>

      <FaqSection id="faq" title={FAQ_TITLE} items={FAQ} />

      <ClosingCta id="authors-closing" title={CLOSING.title} text={CLOSING.text} secondary={CLOSING.secondary} />
    </div>
  </>
);

export default AuthorsBenefitsPage;
