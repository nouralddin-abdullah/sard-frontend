import { NotebookPen } from "lucide-react";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import WriterCta from "./WriterCta";

/** The last section of a writer page: a centred panel with the pen, an h2, one line, and the call to action again. */
const ClosingCta = ({ id, title, text, secondary }) => (
  <section aria-labelledby={id}>
    <Container>
      <div className="flex flex-col items-center gap-3 rounded-sheet bg-surface-container px-4 py-8 text-center md:px-8 lg:py-12">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={NotebookPen} size={28} className="text-on-surface" />
        </span>
        <h2 id={id} className="text-title-lg text-on-surface lg:text-headline-sm">
          {title}
        </h2>
        <p className="max-w-text text-body-lg text-on-surface-variant">{text}</p>
        <WriterCta center secondary={secondary} className="mt-3" />
      </div>
    </Container>
  </section>
);

export default ClosingCta;
