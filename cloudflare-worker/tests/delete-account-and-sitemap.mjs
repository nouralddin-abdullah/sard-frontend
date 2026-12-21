// /delete-account: a real crawler page from the app's own texts (src/locale/ar), in the sitemap; /leaderboard (noindex,
// docs/seo/indexing-decisions.md) out of it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../seo-worker.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0";
Object.defineProperty(globalThis, "caches", { configurable: true, value: { default: { match: async () => undefined, put: async () => undefined } } });

const accountTexts = JSON.parse(await readFile(new URL("../../src/locale/ar/account.json", import.meta.url), "utf8"));
const T = accountTexts.deleteAccount;

const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

const call = (path, userAgent = GOOGLEBOT) => worker.fetch(
  new Request(`${SITE}${path}`, { headers: { "User-Agent": userAgent } }),
  { API_URL: "https://api.test" },
  { waitUntil() {} }
);

function mockFetch() {
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === SITE) return new Response("React app", { status: 200 });
    if (/^\/api\/seo\/(sitemap.*\.xml|duplicates)$/.test(url.pathname)) return new Response("Not found", { status: 404 });
    if (url.pathname === "/api/seo/sitemap") return Response.json([]);
    if (url.pathname === "/api/genre") return Response.json([]);
    // The novel list behind the sitemap's images and near-duplicates (none here).
    if (url.pathname === "/api/novel") return Response.json({ totalPages: 1, items: [] });
    if (/^\/api\/genre\/[^/]+\/novels$/.test(url.pathname)) return Response.json({ items: [], totalItemsCount: 0, totalPages: 0 });
    throw new Error(`Unexpected request: ${url}`);
  };
  return () => { globalThis.fetch = original; };
}

test("crawlers get /delete-account as a full page with the app's title, description, canonical and texts", async () => {
  // With a trailing slash: one 301 to the page's own address, for crawlers and people (SEO batch 3, P3-6).
  for (const userAgent of [GOOGLEBOT, BROWSER]) {
    const slash = await call("/delete-account/?utm_source=play", userAgent);
    assert.equal(slash.status, 301);
    assert.equal(slash.headers.get("Location"), `${SITE}/delete-account?utm_source=play`);
  }
  for (const path of ["/delete-account", "/delete-account?utm_source=play"]) {
    const response = await call(path);
    const html = await response.text();
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    assert.equal(response.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.ok(html.includes(`<title>${escapeHtml(T.metaTitle)}</title>`));
    assert.ok(html.includes(`<meta name="description" content="${escapeHtml(T.metaDescription)}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/delete-account">`));
    assert.ok(html.includes(`<meta property="og:url" content="${SITE}/delete-account">`));
    assert.ok(html.includes(`<h1>${escapeHtml(T.title)}</h1>`));
    assert.ok(html.includes(escapeHtml(T.intro)));
    for (const part of [T.deleted, T.anonymized, T.lost]) {
      assert.ok(html.includes(`<h2>${escapeHtml(part.title)}</h2>`));
      for (const item of part.items) assert.ok(html.includes(`<li>${escapeHtml(item)}</li>`), item);
    }
    assert.ok(html.includes('<a href="mailto:support@sardnovels.com">support@sardnovels.com</a>'));
    assert.equal(html.includes("&lt;mail&gt;"), false);
    assert.ok(html.includes('"@type":"BreadcrumbList"'));
    assert.ok(html.includes("<footer>"));
  }
});

test("people get the app at /delete-account (the form needs it)", async () => {
  const restore = mockFetch();
  try {
    const response = await call("/delete-account", BROWSER);
    assert.equal(await response.text(), "React app");
  } finally { restore(); }
});

test("the sitemap lists /delete-account and no longer lists /leaderboard", async () => {
  const restore = mockFetch();
  try {
    const xml = await (await call("/sitemap.xml")).text();
    assert.equal(xml.split(`<loc>${SITE}/delete-account</loc>`).length - 1, 1);
    assert.equal(xml.includes(`<loc>${SITE}/leaderboard</loc>`), false);
    for (const path of ["/", "/about", "/privacy", "/terms", "/guidelines", "/android", "/authorsbenefits", "/earnings"]) {
      assert.ok(xml.includes(`<loc>${SITE}${path}</loc>`), path);
    }
  } finally { restore(); }
});
