import { ChevronRight, NotebookPen, ShieldCheck, Smartphone } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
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
import { faqJsonLd } from "../writers/faq";
import ChapterMock from "../writers/mocks/ChapterMock";
import MockFrame from "../writers/mocks/MockFrame";
import StudioMock from "../writers/mocks/StudioMock";
import { CLOSING, EARNING, FAQ, FEATURES, HERO, META, RIGHTS, STEPS, STUDIO } from "./content";

const PATH = "/authorsbenefits";
const EARNINGS = { href: "/earnings", label: "كيف تربح من كتابتك" };

/**
 * «مميزات الكتّاب» (docs/design/page-inventory.md Phase 6B): why an Arabic writer should start on Sard today, in the
 * order a writer decides: the promise and «ابدأ الكتابة الآن», what Sard gives her novel, how to start, the studio on
 * the web and in the app, how she earns, what she keeps, her questions, and the call again. Every claim is the
 * product as it is (content.js says where each was checked). Static: no request but the shell's own.
 */
const AuthorsBenefitsPage = () => (
  <>
    <PageMeta title={META.title} description={META.description} path={PATH} jsonLd={faqJsonLd(FAQ)} />
    <div className="flex flex-col gap-14 lg:gap-20">
      <WriterHero
        id="authors-title"
        icon={NotebookPen}
        label={HERO.label}
        title={HERO.title}
        lead={HERO.lead}
        cta={<WriterCta secondary={EARNINGS} />}
        illustration={<ChapterMock />}
      />

      <WriterSection id="why" title="لماذا تكتب على سرد؟" lead="كل ما تحتاجه لتنشر روايتك وتبني جمهورها، في مكان واحد.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} icon={feature.icon} title={feature.title} text={feature.text} />
          ))}
        </ul>
      </WriterSection>

      <WriterSection id="start" title="ابدأ في أربع خطوات">
        <StepList steps={STEPS} />
      </WriterSection>

      <WriterSection id="studio" title={STUDIO.title} lead={STUDIO.lead}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-16">
          <div className="flex min-w-0 flex-col items-start gap-4">
            <ul className="grid w-full gap-3 md:grid-cols-2 lg:grid-cols-1 lg:gap-4">
              {STUDIO.places.map((place) => (
                <Card as="li" key={place.title} className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                      <Icon icon={place.icon} size={24} className="text-on-surface" />
                    </span>
                    <h3 className="text-title-md text-on-surface">{place.title}</h3>
                  </div>
                  <CheckList items={place.items} />
                </Card>
              ))}
            </ul>
            <Button href="/android" variant="tonal" icon={Smartphone}>
              حمّل تطبيق سرد
            </Button>
          </div>
          <MockFrame caption="مثال من «استوديو الكتابة» في تطبيق سرد">
            <StudioMock />
          </MockFrame>
        </div>
      </WriterSection>

      <WriterSection id="earning" title={EARNING.title} lead={EARNING.lead}>
        <ul className="grid gap-3 md:grid-cols-3 lg:gap-4">
          {EARNING.items.map((item) => (
            <FeatureCard key={item.title} icon={item.icon} title={item.title} text={item.text} />
          ))}
        </ul>
        <Button href="/earnings" variant="text" trailingIcon={ChevronRight} mirror className="-ms-3 mt-3">
          تفاصيل نظام الأرباح
        </Button>
      </WriterSection>

      <WriterSection id="rights" title={RIGHTS.title} lead={RIGHTS.lead}>
        <Card padded={false} className="flex flex-col gap-5 p-4 md:flex-row md:items-start md:gap-6 lg:p-6">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
            <Icon icon={ShieldCheck} size={28} className="text-on-surface" />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-4">
            <CheckList items={RIGHTS.items} />
            <Button href="/terms" variant="text" trailingIcon={ChevronRight} mirror className="-ms-3">
              اقرأ شروط الاستخدام
            </Button>
          </div>
        </Card>
      </WriterSection>

      <FaqSection id="faq" title="أسئلة الكتّاب" items={FAQ} />

      <ClosingCta
        id="authors-closing"
        title={CLOSING.title}
        text={CLOSING.text}
        secondary={{ href: "/earnings", label: "نظام الأرباح" }}
      />
    </div>
  </>
);

export default AuthorsBenefitsPage;
