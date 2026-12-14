import { ChevronRight, Mail } from "lucide-react";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import Faq from "./Faq";

const SUPPORT_EMAIL = "support@sardnovels.com";

/**
 * A writer page's questions: on desktop the h2 and where to ask anything else (the help centre, Sard's e-mail) in a
 * start column that stays in view, the questions in the wider end column; stacked on phones.
 */
const FaqSection = ({ id, title, items }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 lg:scroll-mt-24">
    <Container>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <div className="flex flex-col items-start gap-2 lg:sticky lg:top-24 lg:self-start">
          <h2 id={`${id}-title`} className="text-title-lg text-on-surface lg:text-headline-sm">
            {title}
          </h2>
          <p className="text-body-lg text-on-surface-variant">سؤالك ليس هنا؟</p>
          <div className="flex flex-col items-start">
            <Button href="/help" variant="text" size="compact" trailingIcon={ChevronRight} mirror className="-ms-3">
              مركز المساعدة
            </Button>
            <Button href={`mailto:${SUPPORT_EMAIL}`} variant="text" size="compact" icon={Mail} className="-ms-3">
              {SUPPORT_EMAIL}
            </Button>
          </div>
        </div>
        <Faq items={items} />
      </div>
    </Container>
  </section>
);

export default FaqSection;
