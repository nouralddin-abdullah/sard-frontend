import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEGAL_PAGES, legalDisplayText } from "../../utils/legal-pages.js";
import { HELP_ARTICLES } from "../../content/help-articles.js";
import { articleBody, documentSections, headingId, inlineText, nodeText } from "./document.js";

const legalText = (page) =>
  legalDisplayText(readFileSync(new URL(`../../content/legal/${page.file}`, import.meta.url), "utf8"));
const helpText = (article) => readFileSync(new URL(`../../docs/${article.file}`, import.meta.url), "utf8");

test("headingId: letters and digits, everything else a single dash, no dash at either end", () => {
  assert.equal(headingId("1. من نحن وكيف تتواصل معنا"), "1-من-نحن-وكيف-تتواصل-معنا");
  assert.equal(headingId("2.1 بيانات الحساب"), "2-1-بيانات-الحساب");
  assert.equal(headingId("سلّم العقوبات"), "سلم-العقوبات");
  assert.equal(headingId("المواضيع الناضجة في الروايات (جمهور 13+)"), "المواضيع-الناضجة-في-الروايات-جمهور-13");
  assert.equal(headingId("  باختصار  "), "باختصار");
});

test("inlineText and nodeText: the words of a heading without Markdown marks", () => {
  assert.equal(inlineText("**مهم** و[رابط](https://example.com) و`رمز`"), "مهم ورابط ورمز");
  const node = { type: "element", children: [{ type: "text", value: "9. " }, { type: "element", children: [{ type: "text", value: "حذف حسابك" }] }] };
  assert.equal(nodeText(node), "9. حذف حسابك");
});

test("documentSections: the legal pages split at their first section, one unique anchor per ## heading", () => {
  const expected = { privacy: 16, terms: 15, guidelines: 6 };
  for (const page of LEGAL_PAGES) {
    const text = legalText(page);
    const { head, body, sections } = documentSections(text);
    assert.equal(`${head}\n${body}`, text, `${page.key}: head and body make the whole text`);
    assert.match(head, /^# /, `${page.key}: the head starts with the title`);
    assert.doesNotMatch(head, /^## /m, `${page.key}: no section in the head`);
    assert.match(body, /^## /, `${page.key}: the body starts with the first section`);
    assert.equal(sections.length, expected[page.key], `${page.key}: sections`);
    const ids = sections.map((section) => section.id);
    assert.equal(new Set(ids).size, ids.length, `${page.key}: anchors are unique`);
    for (const section of sections) {
      assert.ok(section.id.length > 0 && !/^-|-$/.test(section.id), `${page.key}: «${section.title}» has an anchor`);
    }
  }
  const privacy = documentSections(legalText(LEGAL_PAGES[0])).sections;
  assert.deepEqual(privacy[0], { id: "باختصار", title: "باختصار" });
  assert.deepEqual(privacy[9], { id: "9-حذف-حسابك", title: "9. حذف حسابك" });
});

test("documentSections: headings inside fenced code are not sections; a text without sections is all head", () => {
  const text = "# عنوان\n\nمقدمة\n\n```\n## ليس قسمًا\n```\n\n## قسم\n\nنص";
  const { head, body, sections } = documentSections(text);
  assert.deepEqual(sections, [{ id: "قسم", title: "قسم" }]);
  assert.ok(head.includes("## ليس قسمًا"));
  assert.ok(body.startsWith("## قسم"));
  assert.deepEqual(documentSections("# عنوان\n\nنص"), { head: "# عنوان\n\nنص", body: "", sections: [] });
});

test("articleBody: each help article loses its own «# title» line and keeps everything else", () => {
  assert.equal(HELP_ARTICLES.length, 11);
  for (const article of HELP_ARTICLES) {
    const text = helpText(article);
    const body = articleBody(text, article.title);
    assert.notEqual(body, text, `${article.id}: the title line is removed`);
    assert.ok(text.endsWith(body), `${article.id}: nothing but the title is removed`);
    assert.doesNotMatch(body.replace(/```[\s\S]*?```/g, ""), /^# /m, `${article.id}: no other level-1 heading`);
    assert.match(body, /^## /, `${article.id}: the body starts with its first section`);
  }
  // A first heading that is not the article's title stays.
  assert.equal(articleBody("# عنوان آخر\n\nنص", "كيفية شحن النقاط"), "# عنوان آخر\n\nنص");
});
