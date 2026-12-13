// P3-10 and the genre intros (docs/seo/audit-actions.md). The live robots.txt (Cloudflare's managed block before
// public/robots.txt) keeps PetalBot and Baiduspider out; public/robots.txt says the same and the worker renders no page
// for them, while everyone else's rules stay as they were. The genre intros are three or four honest sentences.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GENRE_PAGES } from "../../src/content/genre-pages.js";
import { GENRES } from "../../src/utils/genreSections.js";
import { BROWSER, NOVELS, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

const robots = await readFile(new URL("../../public/robots.txt", import.meta.url), "utf8");

/** robots.txt groups as RFC 9309 reads them: { agents: [...], rules: ["Allow: /", ...] }, and the Sitemap lines. */
function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const [, field, value] = line.match(/^([^:]+):\s*(.*)$/);
    const name = field.trim().toLowerCase();
    if (name === "sitemap") sitemaps.push(value);
    else if (name === "user-agent") {
      if (!current || current.rules.length) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
    } else current.rules.push(`${field.trim()}: ${value}`);
  }
  return { groups, sitemaps };
}

const PETAL = "Mozilla/5.0 (Linux; Android 7.0;) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)";
const BAIDU = "Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)";

test("public/robots.txt keeps PetalBot and Baiduspider out, as the managed block does; everyone else's rules unchanged", () => {
  const { groups, sitemaps } = parseRobots(robots);
  assert.deepEqual(groups, [
    { agents: ["*"], rules: ["Allow: /", "Allow: /api/og/", "Disallow: /api/", "Disallow: /admin/", "Crawl-delay: 1"] },
    { agents: ["petalbot"], rules: ["Disallow: /"] },
    { agents: ["baiduspider"], rules: ["Disallow: /"] },
  ]);
  assert.deepEqual(sitemaps, ["https://www.sardnovels.com/sitemap.xml"]);
});

test("the worker renders no page for PetalBot or Baiduspider (they get the app, no API call); Googlebot still gets pages", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    for (const userAgent of [PETAL, BAIDU, BROWSER]) {
      for (const path of ["/android", novelUrl(NOVELS.revolution), "/genre/fantasy"]) {
        const response = await call(path, { userAgent });
        assert.equal(await response.text(), "React app", `${path} ${userAgent}`);
        assert.equal(response.headers.get("X-Rendered-By"), null);
      }
    }
    assert.deepEqual(api.apiRequests(), []);
    const google = await call("/android");
    assert.equal(google.headers.get("X-Rendered-By"), "Cloudflare-Worker");
  } finally { api.restore(); }
});

test("genre intros: three or four sentences each, honest (no numbers, no completeness claim), all different", () => {
  const seen = new Set();
  for (const genre of GENRES) {
    const { intro } = GENRE_PAGES[genre.slug];
    // Sentences end with a full stop or a question mark followed by a space (or the end).
    const sentences = intro.split(/(?<=[.؟?])\s+/).filter(Boolean);
    assert.ok(sentences.length >= 3 && sentences.length <= 4, `${genre.slug}: ${sentences.length} sentences`);
    assert.ok(intro.endsWith("."), genre.slug);
    assert.equal(/[0-9٠-٩]|مكتمل|كامل|مرتبة|أفضل|الأكثر/.test(intro), false, genre.slug);
    assert.equal(seen.has(intro), false, genre.slug);
    seen.add(intro);
  }
});
