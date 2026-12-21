import { pageBreadcrumbJsonLd } from "../../utils/seo.js";

// The writer pages' structured data, the same in the app and in the SEO worker's pages for crawlers. The FAQ is a
// schema.org FAQPage (docs/design/web-design-system.md §16) built from the same array the page shows, so it always
// mirrors the visible questions and answers word for word.

/** FAQPage JSON-LD for [{ question, answer }], in the page's order. Answers are plain text, as shown. */
export const faqJsonLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
});

/** A writer page's JSON-LD, one script each: its FAQPage, then its trail (سرد › {name}). */
export const writerPageJsonLd = ({ path, name, faq }) => [faqJsonLd(faq), pageBreadcrumbJsonLd(name, path)];
