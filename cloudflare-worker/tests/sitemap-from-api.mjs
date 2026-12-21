// /sitemap.xml and its parts from the backend (GET /api/seo/sitemap.xml, /api/seo/sitemap-{n}.xml: byte for byte what
// the worker builds, kept in the backend's memory): passed on as they are when they are a whole sitemap of this site;
// otherwise the worker builds the sitemap itself, as it did before the backend had one.
import test from "node:test";
import assert from "node:assert/strict";
import { fakeApi, call, NOVELS, SITE } from "./helpers/fake-api.mjs";

const XML = "application/xml; charset=utf-8";
const novels = Object.values(NOVELS);

/** Runs fn with console.warn and console.error collected (the worker logs why it builds the sitemap itself). */
async function quietly(fn) {
  const logs = { warn: [], error: [] };
  const { warn, error } = console;
  console.warn = (...args) => logs.warn.push(args.join(" "));
  console.error = (...args) => logs.error.push(args.join(" "));
  try {
    await fn(logs);
  } finally {
    Object.assign(console, { warn, error });
  }
  return logs;
}

/** The sitemap the worker builds for the test novels, as the backend would give it. */
async function built() {
  const api = fakeApi(novels);
  try {
    const response = await call("/sitemap.xml");
    assert.equal(response.headers.get("X-Sard-Sitemap"), "worker");
    return await response.text();
  } finally { api.restore(); }
}

const answer = (body, headers = {}) => new Response(body, { headers: { "Content-Type": XML, "Cache-Control": "public, max-age=3600", ...headers } });

test("the backend's sitemap is passed on byte for byte, without building one here, and kept for an hour", async () => {
  const sitemap = await built();
  assert.ok(sitemap.includes(`<loc>${SITE}/novel/`));
  const api = fakeApi(novels, { sitemapXml: (path) => (path === "/api/seo/sitemap.xml" ? answer(sitemap) : undefined) });
  try {
    const response = await call("/sitemap.xml");
    assert.equal(response.status, 200);
    assert.equal(await response.text(), sitemap);
    assert.equal(response.headers.get("Content-Type"), XML);
    assert.equal(response.headers.get("X-Sard-Sitemap"), "api");
    assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600");
    assert.equal(response.headers.get("X-Sard-Partial"), null);
    assert.deepEqual(api.apiRequests(), ["/api/seo/sitemap.xml"]);

    // From the edge cache now: the backend isn't asked again.
    const again = await call("/sitemap.xml");
    assert.equal(await again.text(), sitemap);
    assert.deepEqual(api.apiRequests(), ["/api/seo/sitemap.xml"]);
  } finally { api.restore(); }
});

test("past 50,000 URLs: the backend's sitemap index and each part, by the same number", async () => {
  const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${SITE}/sitemap-1.xml</loc><lastmod>2026-12-01T00:00:00.000Z</lastmod></sitemap>
  <sitemap><loc>${SITE}/sitemap-2.xml</loc><lastmod>2026-12-01T00:00:00.000Z</lastmod></sitemap>
</sitemapindex>`;
  const part = (n) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url><loc>${SITE}/novel/part-${n}</loc><priority>0.8</priority></url>
</urlset>`;
  const api = fakeApi(novels, {
    sitemapXml: (path) => {
      if (path === "/api/seo/sitemap.xml") return answer(index);
      const n = path.match(/^\/api\/seo\/sitemap-([12])\.xml$/)?.[1];
      return n ? answer(part(n)) : undefined;
    },
  });
  try {
    assert.equal(await (await call("/sitemap.xml")).text(), index);
    for (const n of ["1", "2"]) {
      const response = await call(`/sitemap-${n}.xml`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("X-Sard-Sitemap"), "api");
      assert.equal(await response.text(), part(n));
    }
    assert.deepEqual(api.apiRequests(), ["/api/seo/sitemap.xml", "/api/seo/sitemap-1.xml", "/api/seo/sitemap-2.xml"]);
  } finally { api.restore(); }
});

test("a partial copy, or one the backend serves while it rebuilds, is kept for five minutes as the backend says", async () => {
  const sitemap = await built();
  for (const [headers, partial] of [
    [{ "Cache-Control": "public, max-age=300", "X-Sard-Partial": "1" }, "1"],
    [{ "Cache-Control": "public, max-age=300" }, null],
  ]) {
    const api = fakeApi(novels, { sitemapXml: () => answer(sitemap, headers) });
    try {
      const response = await call("/sitemap.xml");
      assert.equal(await response.text(), sitemap);
      assert.equal(response.headers.get("X-Sard-Sitemap"), "api");
      assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
      assert.equal(response.headers.get("X-Sard-Partial"), partial);
    } finally { api.restore(); }
  }
});

test("without a whole sitemap of this site from the backend, the worker builds the same sitemap itself", async () => {
  const sitemap = await built();
  const cases = {
    "the API from before the backend's sitemap (404)": { answer: () => undefined, log: "warn" },
    "no sitemap yet (503)": {
      answer: () => Response.json({ code: "SitemapUnavailable" }, { status: 503, headers: { "Retry-After": "600" } }),
      log: "warn",
    },
    "the request fails": { fail: 0, log: "warn" },
    "a 500": { fail: 500, log: "warn" },
    "not XML": { answer: () => new Response(sitemap, { headers: { "Content-Type": "text/html; charset=utf-8" } }), log: "warn" },
    "cut short": { answer: () => answer(sitemap.slice(0, -20)), log: "error" },
    "empty": { answer: () => answer(""), log: "error" },
    "without the XML declaration": { answer: () => answer(sitemap.replace(/^<\?xml[^>]*>\n/, "")), log: "error" },
    "a page on another site": { answer: () => answer(sitemap.replace(`<loc>${SITE}/novel/`, "<loc>https://other.example/novel/")), log: "error" },
    "no page at all": { answer: () => answer(sitemap.replace(/\n {2}<url>.*<\/url>/gs, "")), log: "error" },
  };
  for (const [name, { answer: reply, fail, log }] of Object.entries(cases)) {
    const api = fakeApi(novels, {
      sitemapXml: reply,
      fail: (path) => (fail !== undefined && path === "/api/seo/sitemap.xml" ? fail : undefined),
    });
    try {
      const logs = await quietly(async () => {
        const response = await call("/sitemap.xml");
        assert.equal(response.status, 200, name);
        assert.equal(response.headers.get("X-Sard-Sitemap"), "worker", name);
        assert.equal(await response.text(), sitemap, name);
      });
      assert.ok(api.apiRequests().includes("/api/seo/sitemap"), name);
      assert.equal(logs[log].filter((line) => line.includes("/api/seo/sitemap.xml")).length, 1, name);
    } finally { api.restore(); }
  }
});

test("a part is only ever a urlset: a sitemap index there means the worker answers itself", async () => {
  const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${SITE}/sitemap-1.xml</loc></sitemap>
</sitemapindex>`;
  const api = fakeApi(novels, { sitemapXml: () => answer(index) });
  try {
    await quietly(async () => {
      // The test catalog fits one file, so the worker has no part 1.
      const response = await call("/sitemap-1.xml");
      assert.equal(response.status, 404);
    });
  } finally { api.restore(); }
});
