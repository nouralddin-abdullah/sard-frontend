import { Helmet } from "react-helmet-async";
import Card from "../Card";
import Container from "../Container";
import PageHeader from "../PageHeader";

const SECTIONS = ["أكمل القراءة", "الأكثر رواجًا", "وصل حديثًا"];

/**
 * /__shell, /__shell/studio, /__shell/auth: a page on the tokens inside each layout shell (docs/design/page-inventory.md,
 * Phase 0C), so the header, footer, bottom nav and account menu can be reviewed in light and dark before any page is
 * migrated (every real route is still legacy, and so forced dark). Dev builds only, like /__ui.
 */
const ShellPreviewPage = ({ layout = "standard" }) => (
  <>
    <Helmet>
      <title>معاينة الإطار | سرد</title>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
    <Container width={layout === "auth" ? "form" : "page"} className="flex flex-col gap-7 pt-6 lg:gap-10 lg:pt-8">
      <PageHeader
        title="معاينة الإطار"
        description="صفحة تجريبية على الرموز الجديدة داخل إطار الموقع، لمراجعة الترويسة والتذييل وشريط التنقل. في نسخة التطوير فقط."
      />
      {SECTIONS.map((title) => (
        <section key={title} className="flex flex-col gap-3">
          <h2 className="text-title-lg text-on-surface">{title}</h2>
          <Card className="min-h-40">
            <p className="text-body-md text-on-surface-variant">محتوى القسم.</p>
          </Card>
        </section>
      ))}
    </Container>
  </>
);

export default ShellPreviewPage;
