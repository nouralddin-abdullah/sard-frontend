import test from "node:test";
import assert from "node:assert/strict";
import { ABOUT_PAGE_NAME, LANDING_DESCRIPTION, SITE_TITLE, SITE_URL, aboutPageJsonLd } from "../utils/seo.js";
import { ABOUT_META, ABOUT_SARD } from "./about-page.js";

// The text the owner approved for «عن سرد», typed here so that any change to it fails.
const APPROVED =
  "سرد (Sard Novels) منصة عربية لقراءة الروايات وكتابتها، يديرها مطوّر مستقل من مصر. ينشر الكتّاب رواياتهم فصلًا بعد فصل، ويقرؤها القرّاء على الموقع أو في تطبيق أندرويد، مع إمكانية تحميل الفصول وقراءتها بدون إنترنت. النشر مجاني، ويربح الكاتب من هدايا القرّاء واشتراكات الوصول المبكر. للتواصل: support@sardnovels.com";

const paragraphText = (parts) => parts.map((part) => (typeof part === "string" ? part : part.label)).join("");

test("«ما هو سرد؟» is the approved text, word for word, split only where a sentence ends", () => {
  const paragraphs = ABOUT_SARD.paragraphs.map(paragraphText);
  assert.equal(ABOUT_SARD.title, "ما هو سرد؟");
  assert.equal(paragraphs.join(" "), APPROVED);
  assert.ok(paragraphs.length <= 3);
  for (const paragraph of paragraphs.slice(0, -1)) assert.ok(paragraph.endsWith("."), paragraph);
});

test("its links: the Android app's page and the support e-mail", () => {
  assert.deepEqual(ABOUT_SARD.paragraphs.flat().filter((part) => typeof part !== "string"), [
    { href: "/android", label: "تطبيق أندرويد" },
    { href: "mailto:support@sardnovels.com", label: "support@sardnovels.com" },
  ]);
});

test("the page's own title and description: the description is whole sentences of the approved text, at most 160", () => {
  assert.equal(ABOUT_META.title, "عن سرد | منصة عربية لقراءة الروايات وكتابتها");
  assert.notEqual(ABOUT_META.title, SITE_TITLE);
  assert.notEqual(ABOUT_META.description, LANDING_DESCRIPTION);
  assert.ok(ABOUT_META.description.length <= 160, String(ABOUT_META.description.length));
  const sentences = (text) => text.split(/(?<=\.) /);
  const approved = sentences(APPROVED);
  for (const sentence of sentences(ABOUT_META.description)) assert.ok(approved.includes(sentence), sentence);
});

test("the AboutPage JSON-LD takes the page's description", () => {
  const block = aboutPageJsonLd(ABOUT_META.description);
  assert.equal(block["@type"], "AboutPage");
  assert.equal(block.url, `${SITE_URL}/about`);
  assert.equal(block.name, ABOUT_PAGE_NAME);
  assert.equal(block.description, ABOUT_META.description);
});
