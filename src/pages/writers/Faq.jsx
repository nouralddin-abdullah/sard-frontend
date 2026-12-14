import { ChevronDown } from "lucide-react";
import Icon from "../../ui/Icon";

/**
 * A page's questions and answers: one native <details> per question (keyboard and screen readers get a disclosure
 * for free, and the answer stays in the page for search engines), on a surface-container panel with dividers. The
 * question is an h3 inside its <summary>; the chevron turns when it opens. The same items make the page's FAQPage
 * JSON-LD (faq.js), so the two always match.
 */
const Faq = ({ items }) => (
  <div className="divide-y divide-outline-variant overflow-hidden rounded-card bg-surface-container">
    {items.map(({ question, answer }) => (
      <details key={question} className="group">
        <summary className="relative flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 state-layer lg:px-5 [&::-webkit-details-marker]:hidden">
          <h3 className="min-w-0 flex-1 text-title-sm text-on-surface">{question}</h3>
          <Icon
            icon={ChevronDown}
            size={20}
            className="text-on-surface-variant transition-transform duration-200 ease-out-cubic group-open:rotate-180"
          />
        </summary>
        <p className="px-4 pb-4 text-body-md text-on-surface-variant lg:px-5 lg:pb-5">{answer}</p>
      </details>
    ))}
  </div>
);

export default Faq;
