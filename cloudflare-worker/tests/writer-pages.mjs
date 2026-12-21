// /authorsbenefits and /earnings: whole crawler pages made from the modules the app's pages show (src/content, the
// worked example, the withdrawal rules), with the app's title, description, canonical and JSON-LD; linked from every
// crawler page's footer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PAYOUT_RULES, WITHDRAWAL_REVIEW } from "../../src/constants/payout-rules.js";
import * as AUTHORS from "../../src/content/authors-benefits-page.js";
import * as EARNINGS from "../../src/content/earnings-page.js";
import { WRITER_CTA, WRITER_HELP } from "../../src/content/writer-pages.js";
import { exampleRows } from "../../src/pages/earnings/worked-example.js";
import { BROWSER, NOVELS, SITE, call, canonical, fakeApi, jsonLd, meta, novelUrl, title } from "./helpers/fake-api.mjs";

const PAGES = [AUTHORS, EARNINGS];
const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
// The heads of the app's own pages, read from a built app (tests/seo-meta.build.spec.js).
const GOLDEN = JSON.parse(await read("tests/seo-meta/golden.json"));

const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
/** Every text a content module shows: its strings but the icons' names, the addresses and the sample screens' captions. */
const textsOf = (value, key = "") => {
  if (["icon", "href", "caption", "PATH", "META"].includes(key)) return [];
  if (typeof value === "string") return [value];
  return Object.entries(value).flatMap(([name, item]) => textsOf(item, name));
};
const headings = (html) => [...html.matchAll(/<h[123]>(.*?)<\/h[123]>/g)].map((m) => m[1]);
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  return value;
};

test("each page has the app's head: title, description, canonical, FAQPage and BreadcrumbList", async () => {
  const api = fakeApi([]);
  try {
    for (const page of PAGES) {
      const response = await call(page.PATH);
      const html = await response.text();
      assert.equal(response.status, 200, page.PATH);
      assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
      assert.equal(response.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
      assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600");
      assert.equal(title(html), page.META.title);
      assert.equal(meta(html, "description"), page.META.description);
      assert.equal(canonical(html), `${SITE}${page.PATH}`);
      const blocks = jsonLd(html);
      assert.deepEqual(blocks.map((block) => block["@type"]), ["FAQPage", "BreadcrumbList"]);
      assert.deepEqual(blocks[0].mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), page.FAQ.map((q) => [q.question, q.answer]));
      assert.deepEqual(blocks[1].itemListElement.map((item) => [item.name, item.item]), [["سرد", `${SITE}/`], [page.HERO.label, `${SITE}${page.PATH}`]]);

      // And the app's page, as its build writes it.
      const app = GOLDEN[page.PATH.slice(1)];
      assert.deepEqual(
        [app.title, app.description, app.canonical, app.og["og:title"], app.og["og:description"], app.og["og:image"], app.h1.page],
        [title(html), meta(html, "description"), canonical(html), meta(html, "og:title"), meta(html, "og:description"), meta(html, "og:image"), [page.HERO.title]]
      );
      assert.deepEqual(sorted(app.jsonLd), sorted(blocks));
    }
    // Static: nothing is asked of the API.
    assert.deepEqual(api.apiRequests(), []);
  } finally { api.restore(); }
});

test("each page shows every text of the app's page, one h1, and the sections in its order", async () => {
  const api = fakeApi([]);
  try {
    const html = Object.fromEntries(await Promise.all(PAGES.map(async (page) => [page.PATH, await (await call(page.PATH)).text()])));
    for (const page of PAGES) {
      const body = html[page.PATH].match(/<main>([\s\S]*)<\/main>/)[1];
      assert.deepEqual([...body.matchAll(/<h1>(.*?)<\/h1>/g)].map((m) => m[1]), [escapeHtml(page.HERO.title)]);
      const texts = textsOf(page).filter((text) => text !== page.HERO.label);
      assert.ok(texts.length > 60, `${page.PATH}: ${texts.length} texts`);
      for (const text of [...texts, ...Object.values(WRITER_CTA), WRITER_HELP.question, WRITER_HELP.link.label, WRITER_HELP.email]) {
        assert.ok(body.includes(`>${escapeHtml(text)}`) || body.includes(`${escapeHtml(text)} <a`), text);
      }
      // A guest's call to action, at the top and at the end; the page's other links.
      assert.equal(body.split(`<a href="/register">${WRITER_CTA.label}</a>`).length, 3);
      assert.equal(body.split(`<a href="/login">${WRITER_CTA.signIn}</a>`).length, 3);
      assert.ok(body.includes(`<a href="${page.HERO.secondary.href}">${page.HERO.secondary.label}</a>`));
      assert.ok(body.includes('<a href="mailto:support@sardnovels.com">'));
      const ids = [...body.matchAll(/<section id="([^"]+)">/g)].map((m) => m[1]);
      assert.equal(new Set(ids).size, ids.length);
      if (page.HERO.secondary.href.startsWith("#")) assert.ok(ids.includes(page.HERO.secondary.href.slice(1)));
    }
    const { FEATURES, STEPS, STUDIO, EARNING, RIGHTS } = AUTHORS;
    assert.deepEqual(
      headings(html["/authorsbenefits"]).filter((text) => [FEATURES, STEPS, STUDIO, EARNING, RIGHTS].some((part) => part.title === text)),
      [FEATURES, STEPS, STUDIO, EARNING, RIGHTS].map((part) => part.title)
    );
    // The worked example's rows and the withdrawal rules are the app's too.
    for (const row of exampleRows()) {
      assert.ok(html["/earnings"].includes(`<dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd>`), row.label);
    }
    for (const rule of [...PAYOUT_RULES, WITHDRAWAL_REVIEW]) assert.ok(html["/earnings"].includes(`<li>${escapeHtml(rule)}</li>`), rule);
  } finally { api.restore(); }
});

test("one source: the app's pages take their texts from those modules and write none of their own", async () => {
  // What is left in the components: the button and the line only a member sees, never on a crawler's page.
  const MEMBERS_ONLY = ["افتح محفظتك", "يفتح «استوديو الكتابة»: رواياتك ومسوداتها وفصولها."];
  const files = {
    "src/pages/authorsbenefits/page.jsx": "../../content/authors-benefits-page",
    "src/pages/earnings/page.jsx": "../../content/earnings-page",
    "src/pages/writers/WriterCta.jsx": "../../content/writer-pages",
    "src/pages/writers/FaqSection.jsx": "../../content/writer-pages",
  };
  for (const [file, module] of Object.entries(files)) {
    const source = await read(file);
    assert.ok(source.includes(`from "${module}"`), `${file} imports ${module}`);
    let code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const text of MEMBERS_ONLY) code = code.replace(text, "");
    assert.deepEqual(code.match(/[^\n]*[\u0600-\u06FF][^\n]*/g), null, file);
  }
  // Each icon the copy names is one its page draws.
  for (const [page, file] of [[AUTHORS, "src/pages/authorsbenefits/page.jsx"], [EARNINGS, "src/pages/earnings/page.jsx"]]) {
    const icons = (await read(file)).match(/const ICONS = \{([\s\S]*?)\};/)[1].match(/\w+/g);
    const named = [...JSON.stringify(page).matchAll(/"icon":"(\w+)"/g)].map((m) => m[1]);
    assert.ok(named.length > 3);
    for (const icon of named) assert.ok(icons.includes(icon), `${file}: ${icon}`);
  }
});

test("a trailing slash is one 301 to the page, for everyone; people get the app", async () => {
  const api = fakeApi([]);
  try {
    for (const { PATH } of PAGES) {
      for (const userAgent of [undefined, BROWSER]) {
        const slash = await call(`${PATH}/?utm_source=x`, userAgent ? { userAgent } : {});
        assert.equal(slash.status, 301);
        assert.equal(slash.headers.get("Location"), `${SITE}${PATH}?utm_source=x`);
      }
      assert.equal(await (await call(PATH, { userAgent: BROWSER })).text(), "React app");
      // Only the page itself: another address under the route's pattern is the app's.
      assert.equal(await (await call(`${PATH}x`)).text(), "React app");
    }
  } finally { api.restore(); }
});

test("every crawler page links both from its footer, and its header links genre pages, not «/» twice or /leaderboard", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const { revolution } = NOVELS;
    for (const path of ["/", "/about", "/genre/fantasy", novelUrl(revolution), novelUrl(revolution, revolution.chapters[0].id), "/profile/Writer_A", "/terms", "/android", "/earnings"]) {
      const html = await (await call(path)).text();
      const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)[1];
      assert.ok(footer.includes('<a href="/authorsbenefits">مميزات الكتّاب</a> | <a href="/earnings">نظام الأرباح</a>'), path);
      const nav = html.match(/<nav aria-label="سرد">(.*?)<\/nav>/)[1];
      assert.equal(
        nav,
        '<a href="/">سرد</a> | <a href="/genre/romance">روايات رومانسية</a> | <a href="/genre/fantasy">روايات فانتازيا</a> | ' +
          '<a href="/genre/mystery">روايات غموض</a> | <a href="/genre/drama">روايات دراما</a>',
        path
      );
      assert.equal(html.includes('href="/leaderboard"'), false, path);
    }
  } finally { api.restore(); }
});
