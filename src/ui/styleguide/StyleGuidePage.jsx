import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import Chip from "../Chip";
import Container from "../Container";
import { formatCompact, formatDate, formatNumber, formatScore } from "../format";
import PageHeader from "../PageHeader";
import DemoControls from "./DemoControls";
import DemoFeedback from "./DemoFeedback";
import DemoNovels from "./DemoNovels";
import DemoOverlays from "./DemoOverlays";
import StyleGuideSection from "./StyleGuideSection";

const READER_THEMES = [
  ["", "بلا"],
  ["light", "فاتحة"],
  ["sepia", "ورقية"],
  ["dark", "داكنة"],
];

const FORMATS = [
  ["formatNumber(1250)", formatNumber(1250)],
  ["formatCompact(1200)", formatCompact(1200)],
  ["formatCompact(98765)", formatCompact(98765)],
  ["formatScore(4.5)", formatScore(4.5)],
  ["formatDate(2025-12-25)", formatDate(new Date(2025, 11, 25, 12))],
];

/**
 * /__ui: every primitive of src/ui in every state (docs/design/web-design-system.md §17), for review and for the visual
 * harness (tests/visual/). Dev builds only: routes.jsx adds the route behind import.meta.env.DEV, so neither the route
 * nor this code is in a production build. `?reader=light|sepia|dark` renders it all inside that reader page theme.
 */
const StyleGuidePage = () => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const reader = READER_THEMES.some(([value]) => value && value === params.get("reader")) ? params.get("reader") : "";

  const readerHref = (value) => {
    const next = new URLSearchParams(search);
    if (value) next.set("reader", value);
    else next.delete("reader");
    const query = next.toString();
    return `/__ui${query ? `?${query}` : ""}`;
  };

  return (
    <div data-reader-theme={reader || undefined} className="min-h-screen bg-surface text-on-surface">
      <Helmet>
        <title>دليل المكوّنات | سرد</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <main id="main">
        <Container className="flex flex-col gap-10 pt-6 pb-16 lg:pt-8">
          <PageHeader
            title="دليل المكوّنات"
            description="مكوّنات واجهة سرد بكل حالاتها، للمراجعة والاختبار. هذه الصفحة في نسخة التطوير فقط."
            breadcrumbs={[{ label: "سرد", href: "/" }, { label: "دليل المكوّنات" }]}
          />
          <nav aria-label="سمة صفحة القارئ" className="flex flex-wrap items-center gap-2">
            <span className="text-label-md text-on-surface-variant">سمة صفحة القارئ:</span>
            {READER_THEMES.map(([value, label]) => (
              <Chip key={value || "none"} href={readerHref(value)} selected={value === reader}>
                {label}
              </Chip>
            ))}
          </nav>

          <DemoControls />
          <DemoOverlays />
          <DemoFeedback />
          <DemoNovels />

          <StyleGuideSection id="format" title="الأرقام والتواريخ">
            <dl className="grid max-w-content grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-body-md">
              {FORMATS.map(([call, output]) => (
                <div key={call} className="contents">
                  <dt dir="ltr" className="text-start text-on-surface-variant">
                    <code>{call}</code>
                  </dt>
                  <dd className="text-on-surface" data-format={call}>
                    {output}
                  </dd>
                </div>
              ))}
            </dl>
          </StyleGuideSection>
        </Container>
      </main>
    </div>
  );
};

export default StyleGuidePage;
