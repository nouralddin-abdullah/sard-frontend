import { Gift, HandCoins, Monitor, Smartphone, Wallet, Zap } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { PAYOUT_RULES, WITHDRAWAL_REVIEW } from "../../constants/payout-rules";
import {
  CLOSING,
  EXAMPLE_SECTION,
  FAQ,
  FAQ_TITLE,
  HERO,
  META,
  PATH,
  READER_POINTS,
  SOURCES,
  STEPS,
  WITHDRAW,
} from "../../content/earnings-page";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import Icon from "../../ui/Icon";
import { walletPath } from "../../ui/layout/nav";
import CheckList from "../writers/CheckList";
import ClosingCta from "../writers/ClosingCta";
import FaqSection from "../writers/FaqSection";
import FeatureCard from "../writers/FeatureCard";
import StepList from "../writers/StepList";
import WriterCta from "../writers/WriterCta";
import WriterHero from "../writers/WriterHero";
import WriterSection from "../writers/WriterSection";
import { writerPageJsonLd } from "../writers/faq";
import EarlyAccessMock from "../writers/mocks/EarlyAccessMock";
import EarningsMock from "../writers/mocks/EarningsMock";
import GiftRowsMock from "../writers/mocks/GiftRowsMock";
import MockFrame from "../writers/mocks/MockFrame";
import { useWriterCta } from "../writers/useWriterCta";
import { exampleRows } from "./worked-example";

/** The icons the copy names (src/content/earnings-page.js). */
const ICONS = { Gift, Monitor, Smartphone, Zap };
const MOCKS = [GiftRowsMock, EarlyAccessMock];

/** «مثال بالأرقام»: the example's figures, worked out from the rules (worked-example.js), as a statement. */
const WorkedExample = () => (
  <Card padded={false} className="p-4 lg:p-6">
    <dl className="divide-y divide-outline-variant">
      {exampleRows().map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <dt className={row.strong ? "text-title-sm text-on-surface" : "text-body-md text-on-surface-variant"}>{row.label}</dt>
          <dd className={row.strong ? "shrink-0 text-title-lg text-on-surface tabular-nums" : "shrink-0 text-title-sm text-on-surface tabular-nums"}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  </Card>
);

/**
 * «نظام الأرباح» (docs/design/page-inventory.md Phase 6B): how a writer earns on Sard, exactly as the product works.
 * The promise (the page's h1 since before the redesign) and «ابدأ الكتابة الآن»; the two sources (gifts, early access);
 * where readers' points come from; the path from a reader's support to the writer's wallet; a worked example computed
 * from the rules; the withdrawal terms the terms of use leave to this page (/terms 5.5); questions; the call again. The
 * whole copy is src/content/earnings-page.js, which the SEO worker's page for crawlers shows too.
 */
const EarningsPage = () => {
  const cta = useWriterCta();
  return (
    <>
      <PageMeta
        title={META.title}
        description={META.description}
        path={PATH}
        jsonLd={writerPageJsonLd({ path: PATH, name: HERO.label, faq: FAQ })}
      />
      <div className="flex flex-col gap-14 lg:gap-20">
        <WriterHero
          id="earnings-title"
          icon={HandCoins}
          label={HERO.label}
          title={HERO.title}
          lead={HERO.lead}
          cta={<WriterCta secondary={HERO.secondary} />}
          illustration={<EarningsMock />}
        />

        <WriterSection id="sources" title={SOURCES.title} lead={SOURCES.lead}>
          <ul className="grid gap-4 lg:grid-cols-2">
            {SOURCES.items.map((source, index) => {
              const Mock = MOCKS[index];
              return (
                <Card as="li" key={source.title} padded={false} className="flex flex-col gap-5 p-4 lg:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                      <Icon icon={ICONS[source.icon]} size={24} className="text-on-surface" />
                    </span>
                    <h3 className="text-title-lg text-on-surface">{source.title}</h3>
                  </div>
                  <p className="text-body-lg text-on-surface-variant">{source.text}</p>
                  <CheckList items={source.facts} />
                  <MockFrame caption={source.caption} className="mt-auto">
                    <Mock />
                  </MockFrame>
                </Card>
              );
            })}
          </ul>
        </WriterSection>

        <WriterSection id="reader-points" title={READER_POINTS.title} lead={READER_POINTS.lead}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:gap-4">
            {READER_POINTS.ways.map((way) => (
              <FeatureCard key={way.title} icon={ICONS[way.icon]} title={way.title} text={way.text} row />
            ))}
          </ul>
        </WriterSection>

        <WriterSection id="path" title={STEPS.title}>
          <StepList steps={STEPS.items} />
        </WriterSection>

        <WriterSection id="example" title={EXAMPLE_SECTION.title}>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:items-start lg:gap-16">
            <div className="flex flex-col gap-4">
              <p className="text-body-lg text-on-surface-variant">{EXAMPLE_SECTION.text}</p>
              <CheckList items={EXAMPLE_SECTION.rules} />
              <p className="text-body-sm text-on-surface-variant">{EXAMPLE_SECTION.note}</p>
            </div>
            <WorkedExample />
          </div>
        </WriterSection>

        <WriterSection id="withdraw" title={WITHDRAW.title} lead={WITHDRAW.lead}>
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 lg:gap-4">
              {WITHDRAW.facts.map((fact) => (
                <div
                  key={fact.label}
                  className="flex flex-col gap-1 rounded-card bg-surface-container p-4 last:col-span-2 md:last:col-span-1"
                >
                  <dt className="text-body-sm text-on-surface-variant">{fact.label}</dt>
                  <dd className="text-title-md text-on-surface">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <Card padded={false} className="flex flex-col gap-5 p-4 lg:p-6">
              <div className="flex flex-col gap-3">
                <h3 className="text-title-md text-on-surface">{WITHDRAW.methodsTitle}</h3>
                <ul className="flex flex-wrap gap-2">
                  {WITHDRAW.methods.map((method) => (
                    <li key={method}>
                      <span className="inline-flex h-8 items-center rounded-full bg-surface-container-high px-3 text-label-lg text-on-surface">
                        {method}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-body-sm text-on-surface-variant">{WITHDRAW.methodsNote}</p>
              </div>
              <div className="flex flex-col gap-3">
                <h3 className="text-title-md text-on-surface">{WITHDRAW.rulesTitle}</h3>
                <CheckList items={[...PAYOUT_RULES, WITHDRAWAL_REVIEW]} />
              </div>
              <div className="flex flex-col items-start gap-3 border-t border-outline-variant pt-5">
                <p className="text-body-md text-on-surface">{WITHDRAW.where}</p>
                {cta.userName && (
                  <Button href={walletPath(cta.userName)} variant="outlined" size="compact" icon={Wallet}>
                    افتح محفظتك
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </WriterSection>

        <FaqSection id="faq" title={FAQ_TITLE} items={FAQ} />

        <ClosingCta id="earnings-closing" title={CLOSING.title} text={CLOSING.text} secondary={CLOSING.secondary} />
      </div>
    </>
  );
};

export default EarningsPage;
