import { normalizeArabic } from "../../utils/arabic-text.js";

// The help centre's search: an article matches when every word of the query is in its title, its topic or its text,
// compared as Arabic is matched across the site (normalizeArabic: no tashkeel or tatweel, أإآ -> ا, ة -> ه, ى -> ي).
// Articles whose title holds more of the words come first. Plain functions, unit-tested (help-search.test.js).

/** Markdown as plain text for matching: link texts without targets, no heading, list, emphasis, quote or table marks. */
export const markdownText = (markdown) =>
  String(markdown ?? "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~]+/g, " ")
    .replace(/(^|\s)-{1,}(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The words of a query, normalized; empty when there is nothing to search for. */
export const searchTerms = (query) => normalizeArabic(query).split(" ").filter(Boolean);

/**
 * The articles that match `query`, best first: [{ ...article }]. `texts` maps an article id to its Markdown; an article
 * whose text has not loaded yet is matched on its title and topic only.
 */
export const searchArticles = (query, articles, texts = {}) => {
  const terms = searchTerms(query);
  if (terms.length === 0) return [];
  return articles
    .map((article, index) => {
      const title = normalizeArabic(article.title);
      const topic = normalizeArabic(article.topic?.title);
      const body = normalizeArabic(markdownText(texts[article.id]));
      const found = terms.every((term) => title.includes(term) || topic.includes(term) || body.includes(term));
      const score = terms.filter((term) => title.includes(term)).length;
      return { article, index, found, score };
    })
    .filter((entry) => entry.found)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.article);
};
