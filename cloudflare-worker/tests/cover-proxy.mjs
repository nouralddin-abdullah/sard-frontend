// /cdn/covers/*: the novels' standard covers from the site's own domain for the web app (Phase 1B; serveCover in
// seo-worker.js, proxiedCoverUrl in src/utils/cover-image.js). Only standard cover files, only as WebP, fetched once from
// the bucket and then served from the edge cache with a year's immutable caching; a file the bucket doesn't have is
// cached for a minute, other errors never; every answer carries a CSP of default-src 'none'.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../seo-worker.js";
import { proxiedCoverUrl } from "../../src/utils/cover-image.js";

const SITE = "https://www.sardnovels.com";
const BUCKET = "https://pub-2da766ccb48c485895ae36b58be35142.r2.dev";
const KEY = "novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f/640.webp";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

/** A fake bucket and edge cache: `answer(url)` decides what the bucket says; requests to it are recorded. */
function setup(answer = () => new Response(WEBP, { headers: { "Content-Type": "image/webp", ETag: '"abc"', "Last-Modified": "Sun, 13 Dec 2026 07:01:25 GMT" } })) {
  const store = new Map();
  Object.defineProperty(globalThis, "caches", {
    configurable: true,
    value: {
      default: {
        match: async (key) => store.get(key.url)?.clone(),
        put: async (key, response) => {
          store.set(key.url, response.clone());
        },
      },
    },
  });
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input) => {
    const url = String(input instanceof Request ? input.url : input);
    requests.push(url);
    if (!url.startsWith(`${BUCKET}/`)) throw new Error(`Unexpected request: ${url}`);
    return answer(url);
  };
  return { requests, store, restore: () => { globalThis.fetch = original; } };
}

const call = async (path, { method = "GET", userAgent = BROWSER, scheme = "https" } = {}) => {
  const waits = [];
  const response = await worker.fetch(
    new Request(`${scheme}://www.sardnovels.com${path}`, { method, headers: { "User-Agent": userAgent } }),
    { API_URL: "https://api.test" },
    { waitUntil: (promise) => waits.push(promise) }
  );
  await Promise.all(waits);
  return response;
};

test("a standard cover comes from the bucket once, then from the edge cache, cached for a year", async () => {
  const fake = setup();
  try {
    const first = await call(`/cdn/covers/${KEY}`);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("content-type"), "image/webp");
    assert.equal(first.headers.get("cache-control"), "public, max-age=31536000, immutable");
    assert.equal(first.headers.get("etag"), '"abc"');
    assert.equal(first.headers.get("last-modified"), "Sun, 13 Dec 2026 07:01:25 GMT");
    assert.equal(first.headers.get("x-content-type-options"), "nosniff");
    assert.equal(first.headers.get("content-security-policy"), "default-src 'none'");
    assert.deepEqual(new Uint8Array(await first.arrayBuffer()), WEBP);
    assert.deepEqual(fake.requests, [`${BUCKET}/${KEY}`]);

    // Again, for a crawler too and with a query string: the same cache entry, no new request to the bucket.
    for (const [path, userAgent] of [[`/cdn/covers/${KEY}`, BROWSER], [`/cdn/covers/${KEY}?v=2`, GOOGLEBOT]]) {
      const again = await call(path, { userAgent });
      assert.equal(again.status, 200);
      assert.deepEqual(new Uint8Array(await again.arrayBuffer()), WEBP);
    }
    assert.equal(fake.requests.length, 1);
    assert.deepEqual([...fake.store.keys()], [`${SITE}/cdn/covers/${KEY}`]);
  } finally {
    fake.restore();
  }
});

test("HEAD answers the headers without a body", async () => {
  const fake = setup();
  try {
    const response = await call(`/cdn/covers/${KEY}`, { method: "HEAD" });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/webp");
    assert.equal(response.body, null);
  } finally {
    fake.restore();
  }
});

test("anything but a standard cover file is a 404, without asking the bucket", async () => {
  const fake = setup();
  try {
    for (const path of [
      "/cdn/covers/",
      "/cdn/covers/covers/my cover.jpg",
      "/cdn/covers/novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f/og.jpg",
      "/cdn/covers/novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4C1D8E2F9A7B4C3D8E1F2A3B4C5D6E7F/640.webp",
      "/cdn/covers/novel-covers%2F..%2F..%2Fprofile-images/x/640.webp",
      "/cdn/covers/novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f/640.webp/x",
      "/cdn/covers/https://evil.test/novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f/640.webp",
    ]) {
      const response = await call(path);
      assert.equal(response.status, 404, path);
      assert.equal(response.headers.get("cache-control"), "no-store", path);
      assert.equal(response.headers.get("content-security-policy"), "default-src 'none'", path);
    }
    assert.deepEqual(fake.requests, []);
  } finally {
    fake.restore();
  }
});

test("only GET and HEAD", async () => {
  const fake = setup();
  try {
    const response = await call(`/cdn/covers/${KEY}`, { method: "POST" });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
    assert.equal(response.headers.get("content-security-policy"), "default-src 'none'");
    assert.deepEqual(fake.requests, []);
  } finally {
    fake.restore();
  }
});

test("a bucket failure or anything but WebP is a 502, never cached, so the next request tries again", async () => {
  let answer;
  const fake = setup((url) => answer(url));
  try {
    const failures = [
      () => new Response("<html>error</html>", { status: 200, headers: { "Content-Type": "text/html" } }),
      () => new Response(WEBP, { status: 200, headers: { "Content-Type": "image/svg+xml" } }),
      () => new Response(WEBP, { status: 200, headers: { "Content-Type": "image/png" } }),
      () => new Response(WEBP, { status: 200 }),
      () => new Response("Error", { status: 500 }),
      () => {
        throw new TypeError("fetch failed");
      },
    ];
    for (const failure of failures) {
      answer = failure;
      const response = await call(`/cdn/covers/${KEY}`);
      assert.equal(response.status, 502);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("content-security-policy"), "default-src 'none'");
    }
    assert.equal(fake.store.size, 0);
    assert.equal(fake.requests.length, failures.length);
    // WebP with parameters or in capitals is still WebP, and served as plain image/webp.
    answer = () => new Response(WEBP, { status: 200, headers: { "Content-Type": "IMAGE/WEBP; charset=binary" } });
    const ok = await call(`/cdn/covers/${KEY}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("content-type"), "image/webp");
  } finally {
    fake.restore();
  }
});

test("a file the bucket doesn't have is a 404, cached for a minute", async () => {
  const fake = setup(() => new Response("Not found", { status: 404 }));
  try {
    const first = await call(`/cdn/covers/${KEY}`);
    assert.equal(first.status, 404);
    assert.equal(first.headers.get("cache-control"), "public, max-age=60");
    assert.equal(first.headers.get("content-security-policy"), "default-src 'none'");
    assert.deepEqual([...fake.store.keys()], [`${SITE}/cdn/covers/${KEY}`]);
    const again = await call(`/cdn/covers/${KEY}`);
    assert.equal(again.status, 404);
    const head = await call(`/cdn/covers/${KEY}`, { method: "HEAD" });
    assert.equal(head.status, 404);
    assert.equal(head.body, null);
    assert.equal(fake.requests.length, 1);
  } finally {
    fake.restore();
  }
});

test("the bucket gets 5 seconds, not the API's 20: a slow bucket is a 502 and the app falls back", async () => {
  const fake = setup();
  const timeouts = [];
  const original = AbortSignal.timeout;
  // Records the timeout asked for and aborts at once, so the test doesn't wait.
  AbortSignal.timeout = (ms) => {
    timeouts.push(ms);
    return AbortSignal.abort(new DOMException("The operation timed out.", "TimeoutError"));
  };
  globalThis.fetch = async (input, init) => {
    fake.requests.push(String(input));
    if (init?.signal?.aborted) throw init.signal.reason;
    return new Response(WEBP, { headers: { "Content-Type": "image/webp" } });
  };
  try {
    const response = await call(`/cdn/covers/${KEY}`);
    assert.deepEqual(timeouts, [5000]);
    assert.equal(response.status, 502);
    assert.equal(fake.store.size, 0);
  } finally {
    AbortSignal.timeout = original;
    fake.restore();
  }
});

test("http goes to https first, like every page", async () => {
  const fake = setup();
  try {
    const response = await call(`/cdn/covers/${KEY}`, { scheme: "http" });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), `${SITE}/cdn/covers/${KEY}`);
    assert.deepEqual(fake.requests, []);
  } finally {
    fake.restore();
  }
});

test("the app's rewritten cover URLs are the ones this route serves, and wrangler.toml routes them", async () => {
  const fake = setup();
  try {
    const rewritten = proxiedCoverUrl(`${BUCKET}/${KEY}`);
    assert.equal(rewritten, `${SITE}/cdn/covers/${KEY}`);
    const response = await call(new URL(rewritten).pathname);
    assert.equal(response.status, 200);
    assert.deepEqual(fake.requests, [`${BUCKET}/${KEY}`]);
  } finally {
    fake.restore();
  }
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.ok(wrangler.includes('pattern = "www.sardnovels.com/cdn/covers/*"'));
});
