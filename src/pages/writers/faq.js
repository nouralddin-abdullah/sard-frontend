// The writer pages' FAQ as schema.org FAQPage JSON-LD (docs/design/web-design-system.md §16). It is built from the same
// array the page shows, so the structured data always mirrors the visible questions and answers word for word.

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
