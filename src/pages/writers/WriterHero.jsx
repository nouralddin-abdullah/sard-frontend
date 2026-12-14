import Container from "../../ui/Container";
import Icon from "../../ui/Icon";

/**
 * The top of a writer page: a short label with its icon, the page's one h1 (the marketing role: headline-lg, display-sm
 * from lg), the promise in body-lg, the call to action, and beside it on desktop (under it on phones) an illustration
 * drawn from the app's own pieces.
 */
const WriterHero = ({ id, icon, label, title, lead, cta, illustration }) => (
  <section aria-labelledby={id} className="pt-6 lg:pt-12">
    <Container>
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-16">
        <div className="flex min-w-0 flex-col items-start gap-4">
          <p className="inline-flex items-center gap-2 text-label-lg text-on-surface-variant">
            <Icon icon={icon} size={20} />
            {label}
          </p>
          <h1 id={id} className="text-headline-lg text-on-surface lg:text-display-sm">
            {title}
          </h1>
          <p className="max-w-text text-body-lg text-on-surface-variant">{lead}</p>
          <div className="mt-2 w-full">{cta}</div>
        </div>
        <div className="min-w-0">{illustration}</div>
      </div>
    </Container>
  </section>
);

export default WriterHero;
