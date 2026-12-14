import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { HELP_ARTICLES, HELP_POPULAR_SEARCHES, HELP_TOPICS, helpArticle } from "../../content/help-articles.js";
import { markdownText, searchArticles, searchTerms } from "./help-search.js";

const DOCS = new URL("../../docs/", import.meta.url);
const texts = Object.fromEntries(
  HELP_ARTICLES.map((article) => [article.id, readFileSync(new URL(article.file, DOCS), "utf8")])
);
const ids = (results) => results.map((article) => article.id);

// The 15 articles the old help centre listed without a file (the audit of 2026-12-13).
const MISSING = [
  "publish-first-novel",
  "follow-writers",
  "explore-novels",
  "two-factor-auth",
  "privacy-settings",
  "report-security",
  "add-chapters",
  "manage-comments",
  "increase-readers",
  "novel-statistics",
  "cant-login",
  "page-loading",
  "images-not-showing",
  "payment-error",
  "formatting-issues",
];

test("the help centre lists exactly the articles that exist, each once, every file listed", () => {
  for (const article of HELP_ARTICLES) {
    assert.ok(existsSync(new URL(article.file, DOCS)), `${article.id}: ${article.file} exists`);
    assert.match(article.id, /^[a-z0-9-]+$/, `${article.id}: an id for the address`);
  }
  assert.equal(new Set(HELP_ARTICLES.map((article) => article.id)).size, HELP_ARTICLES.length);
  const files = readdirSync(DOCS, { recursive: true }).filter((name) => String(name).endsWith(".md"));
  assert.deepEqual(
    HELP_ARTICLES.map((article) => article.file).sort(),
    files.map((name) => String(name).split("\\").join("/")).sort()
  );
  for (const id of MISSING) assert.equal(helpArticle(id), undefined, `${id} is not listed`);
  for (const topic of HELP_TOPICS) assert.ok(topic.articles.length > 0, `${topic.key} has articles`);
  assert.equal(helpArticle("recharge-points").topic.title, "المحفظة والنقاط");
});

test("searchTerms: the words of the query, normalized", () => {
  assert.deepEqual(searchTerms("  كلمة   المرور "), ["كلمه", "المرور"]);
  assert.deepEqual(searchTerms("أنشئ قائمة"), ["انشئ", "قائمه"]);
  assert.deepEqual(searchTerms("   "), []);
});

test("markdownText: the words without Markdown", () => {
  assert.equal(markdownText("## عنوان\n\n- **مهم**: [الشروط](/terms)\n\n| أ | ب |\n|---|---|"), "عنوان مهم : الشروط أ ب");
});

test("searchArticles: titles, topics and texts, every word, normalized, titles first", () => {
  assert.deepEqual(searchArticles("", HELP_ARTICLES, texts), []);
  // Title only, before the texts load; then the texts add the articles that mention it.
  assert.deepEqual(ids(searchArticles("شحن النقاط", HELP_ARTICLES)), ["recharge-points"]);
  // ة and ه, أ and ا are the same letters for matching.
  assert.deepEqual(ids(searchArticles("كيفيه شحن", HELP_ARTICLES, texts)), ["recharge-points"]);
  // In the text: both articles tell what to do when the password is forgotten; the one with more of the words in its
  // title comes first.
  assert.deepEqual(ids(searchArticles("نسيت كلمة المرور", HELP_ARTICLES, texts)), ["change-password", "create-account"]);
  // A topic name finds its articles.
  assert.deepEqual(ids(searchArticles("المحفظة", HELP_ARTICLES)), ["recharge-points", "use-points"]);
  // Every word must be there.
  assert.deepEqual(searchArticles("شحن تويتر", HELP_ARTICLES, texts), []);
});

test("every popular search under the field finds an article", () => {
  for (const query of HELP_POPULAR_SEARCHES) {
    assert.ok(searchArticles(query, HELP_ARTICLES, texts).length > 0, query);
  }
});
