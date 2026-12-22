import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../seo-worker.js";
import { ABOUT_META } from "../../src/content/about-page.js";
import { ABOUT_HEADING, HOME_TITLE, HOME_DESCRIPTION } from "../../src/utils/seo.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0";
const PREVIEW = "Twitterbot/1.0";
Object.defineProperty(globalThis, "caches", { configurable: true, value: { default: { match: async () => undefined, put: async () => undefined } } });

const call = (path, userAgent = GOOGLEBOT, cookie = "") => worker.fetch(
  new Request(`${SITE}${path}`, { headers: { "User-Agent": userAgent, Cookie: cookie } }),
  { API_URL: "https://api.test" },
  { waitUntil() {} }
);

const mockApi = () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === SITE) return new Response("React app", { status: 200 });
    if (url.pathname === "/api/genre" || url.pathname === "/api/competition") return Response.json([]);
    if (url.pathname.startsWith("/api/rankings/")) return Response.json({ items: [] });
    if (/^\/api\/seo\/(sitemap.*\.xml|duplicates)$/.test(url.pathname)) return new Response("Not found", { status: 404 });
    if (url.pathname === "/api/seo/sitemap") return Response.json([]);
    // The novel list behind the sitemap's images and near-duplicates (none here).
    if (url.pathname === "/api/novel") return Response.json({ totalPages: 1, items: [] });
    if (/^\/api\/genre\/[^/]+\/novels$/.test(url.pathname)) return Response.json({ items: [], totalItemsCount: 0, totalPages: 0 });
    throw new Error(`Unexpected request: ${url}`);
  };
  return original;
};

test("legacy URLs return one universal query-preserving 301", async () => {
  const original = mockApi();
  try {
    for (const userAgent of [BROWSER, GOOGLEBOT, PREVIEW]) {
      for (const cookie of ["", "sard-auth-token=test"]) {
        for (const [from, to] of [["/home", "/"], ["/home/", "/"], ["/about/", "/about"]]) {
          const response = await call(`${from}?campaign=old`, userAgent, cookie);
          assert.equal(response.status, 301);
          assert.equal(response.headers.get("Location"), `${SITE}${to}?campaign=old`);
          assert.equal(await response.text(), "");
        }
      }
    }
  } finally { globalThis.fetch = original; }
});

test("root crawler HTML is Home and About crawler HTML is Landing", async () => {
  const original = mockApi();
  try {
    const homeResponse = await call("/");
    const home = await homeResponse.text();
    assert.equal(homeResponse.status, 200);
    assert.ok(home.includes(`<title>${HOME_TITLE}</title>`));
    assert.ok(home.includes(`<meta name="description" content="${HOME_DESCRIPTION}">`));
    assert.ok(home.includes(`<link rel="canonical" href="${SITE}/">`));
    assert.ok(home.includes(`<meta property="og:url" content="${SITE}/">`));
    assert.ok(home.includes("اكتشف الروايات العربية على سرد"));
    assert.ok(home.includes(`"@id":"${SITE}/#website"`));
    assert.equal(home.includes('href="/home"'), false);

    const aboutResponse = await call("/about");
    const about = await aboutResponse.text();
    assert.equal(aboutResponse.status, 200);
    assert.ok(about.includes(`<title>${ABOUT_META.title}</title>`));
    assert.ok(about.includes(`<meta name="description" content="${ABOUT_META.description}">`));
    assert.ok(about.includes(`<link rel="canonical" href="${SITE}/about">`));
    assert.ok(about.includes(`<meta property="og:url" content="${SITE}/about">`));
    // One block: the AboutPage (SEO S5), about the home page's Organization.
    assert.deepEqual([...about.matchAll(/application\/ld\+json/g)].length, 1);
    assert.ok(about.includes(`"@type":"AboutPage"`));
    assert.equal(about.includes('href="/home"'), false);
  } finally { globalThis.fetch = original; }
});

test("/about's crawler HTML has the app's h1, one and the same text (F11)", async () => {
  const original = mockApi();
  try {
    const about = await (await call("/about")).text();
    assert.deepEqual([...about.matchAll(/<h1>(.*?)<\/h1>/g)].map((m) => m[1]), ["اكتشف عالماً من الإبداع"]);
    assert.equal(ABOUT_HEADING, "اكتشف عالماً من الإبداع");
    // The app's /about shows the same constant as its h1 (the hero's title; the SEO golden checks the app's h1 text).
    const content = await readFile(new URL("../../src/pages/landing/content.js", import.meta.url), "utf8");
    assert.match(content, /import \{ ABOUT_HEADING \} from "\.\.\/\.\.\/utils\/seo";/);
    assert.match(content, /export const HERO = \{[^}]*\btitle: ABOUT_HEADING,/);
    const page = await readFile(new URL("../../src/pages/landing/page.jsx", import.meta.url), "utf8");
    assert.match(page, /title=\{HERO\.title\}/);
  } finally { globalThis.fetch = original; }
});

test("Pages and Worker configuration cover the same canonical routes", async () => {
  const redirects = await readFile(new URL("../../public/_redirects", import.meta.url), "utf8");
  assert.ok(redirects.includes("/home / 301"));
  assert.ok(redirects.includes("/home/ / 301"));
  assert.ok(redirects.includes("/about/ /about 301"));
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.ok(wrangler.includes('pattern = "www.sardnovels.com/about*"'));
  const llms = await readFile(new URL("../../public/llms.txt", import.meta.url), "utf8");
  assert.ok(llms.includes(`[الصفحة الرئيسية](${SITE}/)`));
  assert.equal(llms.includes(`${SITE}/home`), false);
});

test("sitemap contains canonical root and About only once and excludes redirects", async () => {
  const original = mockApi();
  try {
    const response = await call("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.equal(xml.split(`<loc>${SITE}/</loc>`).length - 1, 1);
    assert.equal(xml.split(`<loc>${SITE}/about</loc>`).length - 1, 1);
    assert.equal(xml.includes(`<loc>${SITE}/home</loc>`), false);
    assert.equal(xml.includes(`<loc>${SITE}/home/</loc>`), false);
    assert.equal(xml.includes(`<loc>${SITE}/about/</loc>`), false);
  } finally { globalThis.fetch = original; }
});
