// The help articles' texts (src/docs/**/*.md), bundled with the app and loaded on demand: the site has no /src/docs/ in
// production, where fetching one returned the app's own index.html instead of the article.

const FILES = import.meta.glob("../../docs/**/*.md", { query: "?raw", import: "default" });

/** An article's Markdown ({ file } from content/help-articles.js); rejects when the file is not bundled. */
export const loadArticleText = async (article) => {
  const load = FILES[`../../docs/${article.file}`];
  if (!load) throw new Error(`Help article file not bundled: ${article.file}`);
  return load();
};

/** Every listed article's Markdown, by id: { [id]: markdown }. An article that fails to load is left out. */
export const loadArticleTexts = async (articles) => {
  const entries = await Promise.all(
    articles.map((article) =>
      loadArticleText(article).then(
        (text) => [article.id, text],
        () => null
      )
    )
  );
  return Object.fromEntries(entries.filter(Boolean));
};
