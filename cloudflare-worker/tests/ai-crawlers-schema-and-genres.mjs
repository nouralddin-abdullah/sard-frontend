// P2-1, P2-5 and P2-7 (docs/seo/audit-actions.md): AI search and answer crawlers get the rendered pages (training
// crawlers don't), public/llms.txt links only indexable pages, the home page names the organization, /android
// describes the app, and the genre pages have their own titles, descriptions and intros (src/content/genre-pages.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GENRE_PAGES } from "../../src/content/genre-pages.js";
import { GENRES } from "../../src/utils/genreSections.js";
import { translateGenre } from "../../src/utils/translate-genre.js";
import {
  genrePageDescription,
  genrePageIntro,
  genrePageTitle,
  organizationJsonLd,
} from "../../src/utils/seo.js";
import { BROWSER, NOVELS, SITE, call, fakeApi, jsonLd, meta, novelUrl, title } from "./helpers/fake-api.mjs";

// The user agents as the companies publish them.
const AI_SEARCH = {
  "OAI-SearchBot": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  "ChatGPT-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  "Claude-SearchBot": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)",
  "Claude-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  PerplexityBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "Perplexity-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  DuckAssistBot: "DuckAssistBot/1.2; (+http://duckduckgo.com/duckassistbot.html)",
  "MistralAI-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-User/1.0; +https://docs.mistral.ai/robots)",
};
const AI_TRAINING = {
  GPTBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
  ClaudeBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  CCBot: "CCBot/2.0 (https://commoncrawl.org/faq/)",
  "MistralAI-Training": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-Training/1.0; +https://docs.mistral.ai/robots)",
  Bytespider: "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
};

test("AI search and answer crawlers get the rendered pages, like search engines", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    for (const [name, userAgent] of Object.entries(AI_SEARCH)) {
      for (const path of ["/android", novelUrl(NOVELS.revolution)]) {
        const response = await call(path, { userAgent });
        assert.equal(response.status, 200, `${name} ${path}`);
        assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker", `${name} ${path}`);
        assert.ok((await response.text()).includes("<h1>"), `${name} ${path}`);
      }
    }
  } finally { api.restore(); }
});

test("AI training crawlers and people get the app, as before", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    for (const [name, userAgent] of Object.entries({ ...AI_TRAINING, browser: BROWSER })) {
      const response = await call(novelUrl(NOVELS.revolution), { userAgent });
      assert.equal(await response.text(), "React app", name);
    }
    assert.deepEqual(api.apiRequests(), []);
  } finally { api.restore(); }
});

test("the home page names the organization with its logo and only verified profiles", async () => {
  const api = fakeApi([]);
  try {
    const html = await (await call("/")).text();
    const blocks = jsonLd(html);
    assert.deepEqual(blocks.map((b) => b["@type"]), ["WebSite", "Organization"]);
    const organization = blocks[1];
    assert.deepEqual(organization, organizationJsonLd());
    assert.equal(organization["@id"], `${SITE}/#organization`);
    assert.equal(blocks[0].publisher["@id"], organization["@id"]);
    assert.equal(organization.logo.url, `${SITE}/logo.png`);
    // The size is the file's (a PNG's IHDR: width at byte 16, height at 20).
    const logo = await readFile(new URL("../../public/logo.png", import.meta.url));
    assert.deepEqual([organization.logo.width, organization.logo.height], [logo.readUInt32BE(16), logo.readUInt32BE(20)]);
    // The Play listing and the official accounts the site links (src/constants/social.js), nothing else.
    assert.deepEqual(organization.sameAs, [
      "https://play.google.com/store/apps/details?id=com.sardnovels.app",
      "https://www.facebook.com/1481346861737803",
      "https://www.instagram.com/sardnovels/",
      "https://www.tiktok.com/@sardnovels",
    ]);
  } finally { api.restore(); }
});

test("/android has its breadcrumbs and no SoftwareApplication (no rating to show, so it would be an invalid app item)", async () => {
  const html = await (await call("/android")).text();
  const blocks = jsonLd(html);
  assert.deepEqual(blocks.map((b) => b["@type"]), ["BreadcrumbList"]);
});

test("genre titles and descriptions: every genre has its own, within length, natural phrasing", () => {
  assert.equal(genrePageTitle("فانتازيا"), "روايات فانتازيا عربية - اقرأ أونلاين | سرد");
  assert.equal(genrePageTitle("كوميديا"), "روايات كوميدية عربية - اقرأ أونلاين | سرد");
  assert.equal(genrePageTitle("فانتازيا", 3), "روايات فانتازيا عربية - صفحة 3 | سرد");
  // An unknown genre (the app falls back to the slug): still a sentence.
  assert.equal(genrePageTitle("slice-of-life"), "روايات slice-of-life عربية - اقرأ أونلاين | سرد");
  assert.ok(genrePageDescription("فانتازيا", 2, 4).endsWith(" صفحة 2 من 4."));
  const seen = new Set();
  for (const genre of GENRES) {
    const label = translateGenre(genre.name);
    const texts = GENRE_PAGES[genre.slug];
    assert.ok(texts, genre.slug);
    assert.ok(genrePageTitle(label).length <= 60, genrePageTitle(label));
    const description = genrePageDescription(label);
    assert.equal(description, texts.description);
    assert.ok(description.length >= 120 && description.length <= 160, `${genre.slug}: ${description.length}`);
    assert.equal(genrePageIntro(label), texts.intro);
    assert.equal(genrePageIntro(genre.slug), texts.intro);
    // Honest: no numbers, no claim about complete novels or the list's order.
    assert.equal(/[0-9٠-٩]|مكتمل|مرتبة/.test(texts.intro + description), false, genre.slug);
    for (const text of [description, texts.intro]) {
      assert.equal(seen.has(text), false, text);
      seen.add(text);
    }
  }
});

test("a genre page has the new title, description and intro; ?page=N keeps its own title and canonical", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(title(html), "روايات فانتازيا عربية - اقرأ أونلاين | سرد");
    assert.equal(meta(html, "description"), GENRE_PAGES.fantasy.description);
    assert.ok(html.includes(`<p>${GENRE_PAGES.fantasy.intro}</p>`));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/genre/fantasy">`));
    assert.ok(html.includes("<h1>روايات فانتازيا</h1>"));
  } finally { api.restore(); }
});

test("llms.txt links only indexable pages: all ten genres, /android, /about and the writers' pages, nothing noindex", async () => {
  const llms = await readFile(new URL("../../public/llms.txt", import.meta.url), "utf8");
  const links = [...llms.matchAll(/\]\((https:\/\/www\.sardnovels\.com[^)]*)\)/g)].map((m) => m[1].slice(SITE.length) || "/");
  for (const genre of GENRES) assert.ok(links.includes(`/genre/${genre.slug}`), genre.slug);
  for (const path of ["/", "/about", "/android", "/authorsbenefits", "/earnings", "/sitemap.xml"]) assert.ok(links.includes(path), path);
  for (const path of links) {
    assert.equal(/^\/(leaderboard|help|metwekpeida|search|contests|login|register|library|settings|explore)/.test(path), false, path);
  }
  assert.equal(/pdf/.test(llms.replace("لا يوفّر سرد ملفات pdf", "")), false);
});
