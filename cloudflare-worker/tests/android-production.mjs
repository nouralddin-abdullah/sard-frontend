import test from "node:test";
import assert from "node:assert/strict";
import worker from "../seo-worker.js";
import { ANDROID_BETA_NAME, ANDROID_PLAY_URL } from "../../src/utils/android-beta.js";
import { ANDROID_BETA_PAGE as PAGE } from "../../src/content/android-beta-page.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

Object.defineProperty(globalThis, "caches", {
  configurable: true,
  value: {
    default: { match: async () => undefined, put: async () => undefined },
  },
});

const crawler = (path) =>
  worker.fetch(
    new Request(`${SITE}${path}`, { headers: { "User-Agent": GOOGLEBOT } }),
    { API_URL: "https://api.test" },
    { waitUntil() {} }
  );

test("Android crawler HTML contains only production content and direct Play links", async () => {
  // With a trailing slash: one 301 to the page's own address (SEO batch 3, P3-6).
  for (const path of ["/android/", "/Android/", "/android/?utm_source=x"]) {
    const response = await crawler(path);
    assert.equal(response.status, 301, path);
    assert.equal(response.headers.get("Location"), `${SITE}/android${path.includes("?") ? "?utm_source=x" : ""}`, path);
  }
  for (const path of ["/android", "/Android"]) {
    const response = await crawler(path);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    assert.ok(html.includes(`<title>${PAGE.title}</title>`));
    assert.ok(html.includes(`<meta name="description" content="${PAGE.description}">`));
    assert.ok(html.includes(`<meta property="og:title" content="${PAGE.title}">`));
    assert.ok(html.includes(`<meta property="og:description" content="${PAGE.description}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/android">`));
    assert.ok(html.includes(`<meta property="og:image" content="${SITE}/og-android.jpg">`));
    assert.ok(html.includes(`<h1>${PAGE.hero.title}</h1>`));
    assert.ok(html.includes(PAGE.hero.text));
    assert.ok(html.includes(PAGE.download.heading));
    assert.ok(html.includes(PAGE.download.text));
    assert.ok(html.includes(`<footer>`));
    assert.ok(html.includes(`<a href="/android">${ANDROID_BETA_NAME}</a>`));

    const playHref = `href="${ANDROID_PLAY_URL.replaceAll("&", "&amp;")}"`;
    assert.equal(html.split(playHref).length - 1, 2);

    for (const legacy of [
      "انضم إلى المختبِرين",
      "كيف تنضم إلى التجربة؟",
      "ما نطلبه من المختبِرين",
      "14 يومًا",
      "بريد Google",
      "راسلنا على واتساب",
      "راسلنا بالبريد",
      "متى يصبح متاحًا للجميع؟",
      "wa.me",
      "mailto:",
    ]) {
      assert.equal(html.includes(legacy), false, legacy);
    }

    for (const image of [
      "/app-screens/hero-1600.webp",
      "/app-screens/01-home-668.webp",
      "/app-screens/02-novel-668.webp",
      "/app-screens/03-reader-668.webp",
      "/app-screens/04-quote-668.webp",
      "/app-screens/05-library-668.webp",
      "/app-screens/06-gifts-668.webp",
    ]) {
      assert.ok(html.includes(image), image);
    }
  }
});

test("sitemap keeps the Android production page", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (/^\/api\/seo\/(sitemap.*\.xml|duplicates)$/.test(url.pathname)) return new Response("Not found", { status: 404 });
    if (url.pathname === "/api/seo/sitemap") return Response.json([]);
    if (url.pathname === "/api/genre") return Response.json([]);
    // The novel list behind the sitemap's images and near-duplicates (none here).
    if (url.pathname === "/api/novel") return Response.json({ totalPages: 1, items: [] });
    if (/^\/api\/genre\/[^/]+\/novels$/.test(url.pathname)) return Response.json({ items: [], totalItemsCount: 0, totalPages: 0 });
    throw new Error(`Unexpected API request: ${url}`);
  };
  try {
    const response = await crawler("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.ok(xml.includes(`<loc>${SITE}/android</loc>`));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
