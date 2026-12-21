// http -> https on www for everyone, and real 404s for crawlers on the worker's routes when the novel, chapter or member
// can't exist (malformed slugs and ids, which the API answers with 400) or doesn't (404).
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../seo-worker.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0";
const PREVIEW = "WhatsApp/2.23";
Object.defineProperty(globalThis, "caches", { configurable: true, value: { default: { match: async () => undefined, put: async () => undefined } } });

const call = (url, { userAgent = GOOGLEBOT, method = "GET" } = {}) => worker.fetch(
  new Request(url, { method, headers: { "User-Agent": userAgent } }),
  { API_URL: "https://api.test" },
  { waitUntil() {} }
);

const NOVEL_ID = "11111111-2222-4333-8444-555555555555";
const CHAPTER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const NOVEL = {
  id: NOVEL_ID,
  title: "رواية الاختبار",
  slug: "abcde-رواية-الاختبار",
  summary: "ملخص الرواية.",
  author: { displayName: "كاتب", userName: "writer" },
  genresList: [],
};

/** A fake API and app: records requests; knows one novel with one chapter, and answers like the real API otherwise. */
function mockFetch() {
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push(url.toString());
    if (url.origin === SITE || url.protocol === "http:") return new Response("React app", { status: 200 });
    const path = decodeURIComponent(url.pathname);
    if (path === `/api/novel/${NOVEL.slug}`) return Response.json(NOVEL);
    if (path === `/api/novel/${NOVEL_ID}/chapter`) return Response.json([{ id: CHAPTER_ID, title: "الفصل الأول" }]);
    if (path.toLowerCase() === `/api/novel/${NOVEL_ID}/chapter/${CHAPTER_ID}`) { // GUIDs in any case, as the API
      return Response.json({ id: CHAPTER_ID, title: "الفصل الأول", paragraphs: [{ orderIndex: 0, content: "<p>نص الفصل.</p>" }] });
    }
    if (path.startsWith(`/api/novel/${NOVEL_ID}/chapter/`)) return new Response("Not found", { status: 404 });
    if (path.startsWith("/api/novels/")) return Response.json({ items: [] });
    // The genres' novel lists, read for the novel list's covers (none here).
    if (/^\/api\/genre\/[^/]+\/novels$/.test(path)) return Response.json({ items: [], totalItemsCount: 0, totalPages: 0 });
    // The novel list (renamed slugs, links between novels).
    if (path === "/api/novel") return Response.json({ totalPages: 1, items: [{ id: NOVEL_ID, slug: NOVEL.slug, title: NOVEL.title }] });
    if (/^\/api\/seo\/(sitemap.*\.xml|duplicates)$/.test(path)) return new Response("Not found", { status: 404 });
    if (path === "/api/seo/sitemap") return Response.json([]);
    // The real API: 400 for a slug or user name it can't read (blank), 404 for one it doesn't know.
    if (path.startsWith("/api/novel/") || path.startsWith("/api/User/")) {
      const key = path.split("/")[3];
      const unreadable = !key.trim() || key.length > 200;
      return unreadable ? Response.json({ title: "البيانات المرسلة غير صالحة." }, { status: 400 }) : new Response("Not found", { status: 404 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  return { requests, restore: () => { globalThis.fetch = original; } };
}

const novelPath = `/novel/${encodeURIComponent(NOVEL.slug)}`;

test("http on www is one 301 to https with the same path and query, for every visitor and method", async () => {
  const api = mockFetch();
  try {
    for (const userAgent of [GOOGLEBOT, BROWSER, PREVIEW]) {
      for (const method of ["GET", "HEAD"]) {
        for (const path of ["/", "/genre/fantasy?page=2", `${novelPath}/chapter/${CHAPTER_ID}`, "/sitemap.xml", "/api/og/novel/x?v=1", "/privacy/", "/android"]) {
          const response = await call(`http://www.sardnovels.com${path}`, { userAgent, method });
          assert.equal(response.status, 301, `${method} ${path} as ${userAgent}`);
          // A page address with a trailing slash goes straight to the https address without it (SEO batch 3, P3-6).
          assert.equal(response.headers.get("Location"), `${SITE}${path === "/privacy/" ? "/privacy" : path}`);
        }
      }
    }
    // Nothing was rendered or fetched for them.
    assert.deepEqual(api.requests, []);
  } finally { api.restore(); }
});

test("legacy addresses over http still take one hop, straight to the https canonical", async () => {
  for (const [from, to] of [["/home?ref=x", "/?ref=x"], ["/home/", "/"], ["/about/?a=1", "/about?a=1"]]) {
    const response = await call(`http://www.sardnovels.com${from}`);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("Location"), `${SITE}${to}`);
  }
});

test("https requests and other hosts (wrangler dev on localhost) are not redirected", async () => {
  const api = mockFetch();
  try {
    const page = await call(`${SITE}${novelPath}`);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    const local = await call(`http://127.0.0.1:8787${novelPath}`);
    assert.equal(local.status, 200);
    assert.equal(local.headers.get("X-Rendered-By"), "Cloudflare-Worker");
  } finally { api.restore(); }
});

test("a novel or chapter that can't exist is a 404 for crawlers, not the app's 200 shell", async () => {
  const api = mockFetch();
  try {
    for (const path of [
      "/novel/%E0%A4%A", // not valid percent-encoding
      "/novel/%20", // blank: the API answers 400
      `/novel/${"x".repeat(300)}`, // the API can't read it: 400
      "/novel/00000-unknown", // the API answers 404
      `${novelPath}/chapter/not-a-chapter-id`,
      `${novelPath}/chapter/------------------------------------`, // 36 characters, but no GUID
      `${novelPath}/chapter/00000000-0000-0000-0000-000000000000`, // a GUID the novel doesn't have
      `/novel/%20/chapter/${CHAPTER_ID}`,
      "/profile/%20",
      "/profile/unknown-member",
    ]) {
      const response = await call(`${SITE}${path}`);
      assert.equal(response.status, 404, path);
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex", path);
      assert.ok((await response.text()).includes('<meta name="robots" content="noindex">'), path);
    }
  } finally { api.restore(); }
});

test("real chapters still render, whatever the case of their id; people always get the app", async () => {
  const api = mockFetch();
  try {
    const response = await call(`${SITE}${novelPath}/chapter/${CHAPTER_ID.toUpperCase()}`);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${novelPath}/chapter/${CHAPTER_ID}">`));
    assert.ok(html.includes("نص الفصل."));

    for (const path of [`${novelPath}/chapter/not-a-chapter-id`, "/novel/%20"]) {
      const app = await call(`${SITE}${path}`, { userAgent: BROWSER });
      assert.equal(app.status, 200, path);
      assert.equal(await app.text(), "React app");
    }
  } finally { api.restore(); }
});

test("app pages under /novel/ that the worker doesn't render still go to the app", async () => {
  const api = mockFetch();
  try {
    for (const path of [`${novelPath}/leaderboard`, `${novelPath}/supporters`, `/novel/${NOVEL_ID}/wikipedia/${CHAPTER_ID}/edit`]) {
      const response = await call(`${SITE}${path}`);
      assert.equal(response.status, 200, path);
      assert.equal(await response.text(), "React app", path);
    }
  } finally { api.restore(); }
});
