// SEO S5 (P2-7): every crawler page links «عن سرد» (/about) in its footer, as the app's footer does, and /about says
// what it is: an AboutPage about the home page's Organization (the same @id and facts), the block the app writes too.
// «ما هو سرد؟», the title and the description are the app's as well (src/content/about-page.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ABOUT_META, ABOUT_SARD } from "../../src/content/about-page.js";
import { ABOUT_HEADING, ABOUT_PAGE_NAME, aboutPageJsonLd, organizationJsonLd } from "../../src/utils/seo.js";
import { NOVELS, SITE, call, fakeApi, jsonLd, novelUrl } from "./helpers/fake-api.mjs";
import { schemaProblems } from "./helpers/schema-org.mjs";

test("every crawler page's footer links /about", async () => {
  const api = fakeApi(Object.values(NOVELS));
  const { revolution } = NOVELS;
  try {
    for (const path of ["/", "/about", "/android", "/privacy", "/delete-account", "/genre/fantasy", "/profile/Writer_A",
      novelUrl(revolution), novelUrl(revolution, revolution.chapters[0].id)]) {
      const html = await (await call(path)).text();
      const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1] ?? "";
      assert.ok(footer.includes(`<a href="/about">${ABOUT_PAGE_NAME}</a>`), path);
    }
  } finally { api.restore(); }
});

test("/about is an AboutPage of the site about its Organization, as the app writes it", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const blocks = jsonLd(await (await call("/about")).text());
    assert.deepEqual(blocks, [JSON.parse(JSON.stringify(aboutPageJsonLd(ABOUT_META.description)))]);
    const [about] = blocks;
    assert.equal(about["@type"], "AboutPage");
    assert.equal(about.url, `${SITE}/about`);
    assert.equal(about.name, "عن سرد");
    assert.equal(about.description, ABOUT_META.description);
    assert.equal(about.isPartOf["@id"], `${SITE}/#website`);
    // The home page's Organization, whole and by the same @id, without a second @context.
    const { "@context": context, ...organization } = organizationJsonLd();
    assert.equal(context, "https://schema.org");
    assert.deepEqual(about.mainEntity, JSON.parse(JSON.stringify(organization)));
    assert.deepEqual(schemaProblems(about), []);
    const home = jsonLd(await (await call("/")).text()).find((b) => b["@type"] === "Organization");
    assert.equal(about.mainEntity["@id"], home["@id"]);
  } finally { api.restore(); }
});

// The text the owner approved, typed: what a crawler reads must be exactly this.
const APPROVED =
  "سرد (Sard Novels) منصة عربية لقراءة الروايات وكتابتها، يديرها مطوّر مستقل من مصر. ينشر الكتّاب رواياتهم فصلًا بعد فصل، ويقرؤها القرّاء على الموقع أو في تطبيق أندرويد، مع إمكانية تحميل الفصول وقراءتها بدون إنترنت. النشر مجاني، ويربح الكاتب من هدايا القرّاء واشتراكات الوصول المبكر. للتواصل: support@sardnovels.com";

test("/about says what Sard is right after the h1, in the approved words, with links to the app and the e-mail", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const html = await (await call("/about")).text();
    const section = html.match(/<h1>(.*?)<\/h1>\s*<section>\s*<h2>(.*?)<\/h2>([\s\S]*?)<\/section>/);
    assert.ok(section, "the section follows the h1");
    assert.equal(section[1], ABOUT_HEADING);
    assert.equal(section[2], ABOUT_SARD.title);
    const paragraphs = [...section[3].matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
    assert.equal(paragraphs.map((p) => p.replace(/<[^>]*>/g, "")).join(" "), APPROVED);
    assert.deepEqual(paragraphs.join(" ").match(/<a .*?<\/a>/g), [
      '<a href="/android">تطبيق أندرويد</a>',
      '<a href="mailto:support@sardnovels.com">support@sardnovels.com</a>',
    ]);
    // The paragraph it replaced is gone; the wiki paragraph, the accounts and the lists stay.
    assert.equal(html.includes("يكتب فيها كتّاب عرب رواياتهم الأصلية"), false);
    for (const kept of ["ولكل رواية موسوعة يبني فيها كاتبها عالمها", "<p>تابع سرد على ", "<h2>أحدث الروايات</h2>", "<h2>تصفح حسب النوع</h2>"]) {
      assert.ok(html.includes(kept), kept);
    }
  } finally { api.restore(); }
});

test("/about has its own title and description, in the share tags too", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const html = await (await call("/about")).text();
    const { title, description } = ABOUT_META;
    for (const tag of [
      `<title>${title}</title>`,
      `<meta name="description" content="${description}">`,
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${description}">`,
      `<meta name="twitter:title" content="${title}">`,
      `<meta name="twitter:description" content="${description}">`,
    ]) assert.equal(html.split(tag).length - 1, 1, tag);
  } finally { api.restore(); }
});

test("one source: the app's /about takes the text, title and description from the module the worker reads", async () => {
  const page = await readFile(new URL("../../src/pages/landing/page.jsx", import.meta.url), "utf8");
  assert.ok(page.includes('import { ABOUT_META, ABOUT_SARD } from "../../content/about-page";'));
  for (const use of ["ABOUT_SARD.title", "ABOUT_SARD.paragraphs", "title={ABOUT_META.title}", "description={ABOUT_META.description}", "aboutPageJsonLd(ABOUT_META.description)"]) {
    assert.ok(page.includes(use), use);
  }
});
