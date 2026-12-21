// The novel catalog's near-duplicate decisions from the backend (GET /api/seo/duplicates: the decisions its sitemap was
// built with, near-duplicates.js's rule on the same data): taken whole when the answer is valid, so a catalog build reads
// no chapter list; otherwise (an API from before it, the backend's 503, an error, a body that isn't valid, even in one
// entry) the worker decides them itself as before, never a mix of the two. One log line per build says which.
import test from "node:test";
import assert from "node:assert/strict";
import { SITE, call, canonical, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

const text = (content) => [{ orderIndex: 0, content, contentType: "text" }];
const novel = (id, slug, title, author, chapters, createdAt) => ({
  id, slug, title, status: "Ongoing", summary: "ملخص مكرر للرواية في نسختيها.", createdAt,
  author: { userName: author, displayName: author }, genresList: [{ slug: "mystery", name: "Mystery" }],
  chapters: chapters.map(([cid, ctitle]) => ({ id: cid, title: ctitle, paragraphs: text("كان المطر يهطل على المدينة القديمة حين فتح سالم الباب.") })),
});
const cid = (n) => `c0c0c0c0-0000-4000-8000-${String(n).padStart(12, "0")}`;

// The pairs of near-duplicates.mjs: the worker finds the saga copy the same as the kept saga (its two chapters are the
// kept one's first two) and the world copy near-empty.
const SAGA_KEPT = novel("aaaa1000-0000-4000-8000-000000000000", "aaaa1-ملحمة-البحر-وحقيقة-الأرض", "ملحمة البحر وحقيقة الأرض", "Sailor",
  [[cid(1), "افتتاحية الجزء الرابع و الفصل الأول: ما وراء الأفق"], [cid(2), "الفصل الثاني: بحر الأسماء"], [cid(3), "الفصل الثالث: الجزيرة"]], "2026-08-02T21:28:37.898639");
const SAGA_COPY = novel("aaaa2000-0000-4000-8000-000000000000", "aaaa2-ملحمة-البحر-و-حقيقة-الأرض-🌊", "ملحمة البحر و حقيقة الأرض 🌊", "sailor",
  [[cid(4), "الجزء الرابع الفصل الأول: ما وراء الأفق"], [cid(5), "الجزء الرابع    الفصل الثاني: بحر الأسماء"]], "2026-07-24T17:14:02.767417");
const WORLD_KEPT = novel("bbbb1000-0000-4000-8000-000000000000", "bbbb1-في-عالم-ٱخر-", "في عالم ٱخر ", "Rose",
  [[cid(6), "«في عالمٍ آخر»"], [cid(7), "الباب الذي لم يكن موجوداً"]], "2026-09-17T18:44:47.3539438");
const WORLD_COPY = novel("bbbb2000-0000-4000-8000-000000000000", "bbbb2-في-عالم-ٱخر", "في عالم ٱخر", "Rose",
  [[cid(8), "نبدٱ من جديد"]], "2026-09-17T18:19:19.4887008");
const ALL = [SAGA_KEPT, SAGA_COPY, WORLD_KEPT, WORLD_COPY];

// What the worker decides itself.
const WORKER_DECISIONS = {
  [SAGA_COPY.id]: { keep: SAGA_KEPT.id, same: true, chapters: { [cid(4)]: cid(1), [cid(5)]: cid(2) } },
  [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: false },
};
// The backend's answer in these tests is the other way round, so a test can tell whose decisions a page follows.
const API_DECISIONS = {
  [SAGA_COPY.id]: { keep: SAGA_KEPT.id, same: false },
  [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: true, chapters: { [cid(8)]: cid(7) } },
};
const CHAPTER_LISTS = ALL.map((n) => `/api/novel/${n.id}/chapter`).sort();

const answer = (body, headers = {}) =>
  Response.json(body, { headers: { "Cache-Control": "public, max-age=3600", ...headers } });
const upper = (decisions) => Object.fromEntries(Object.entries(decisions).map(([copy, d]) => [copy.toUpperCase(), {
  ...d,
  keep: d.keep.toUpperCase(),
  ...(d.chapters ? { chapters: Object.fromEntries(Object.entries(d.chapters).map(([c, k]) => [c.toUpperCase(), k.toUpperCase()])) } : {}),
}]));

/**
 * Builds the catalog (through a genre page, which reads it and no chapter list or sitemap data of its own) with the
 * fake API's options, then runs pages(api) on the warm catalog. Returns the catalog as stored at the edge, its
 * Cache-Control, the build's API requests and those that are chapter lists, and what was logged (log: console.log).
 */
async function withCatalog(options, pages = async () => {}) {
  const api = fakeApi(ALL, options);
  const stored = new Map();
  const put = caches.default.put;
  caches.default.put = async (key, response) => {
    stored.set(key.url, response.clone());
    return put(key, response);
  };
  const logs = { log: [], error: [] };
  const { log, error } = console;
  console.log = (...args) => logs.log.push(args.join(" "));
  console.error = (...args) => logs.error.push(args.join(" "));
  try {
    assert.equal((await call("/genre/mystery")).status, 200);
    const requests = api.apiRequests();
    const [, entry] = [...stored].find(([url]) => /\/__seo-worker\/novel-catalog-v\d+\.json$/.test(url));
    const result = {
      catalog: await entry.clone().json(),
      cacheControl: entry.headers.get("Cache-Control"),
      requests,
      chapterLists: requests.filter((r) => /^\/api\/novel\/[^/]+\/chapter$/.test(r)).sort(),
      logs,
    };
    await pages(api);
    return result;
  } finally {
    Object.assign(console, { log, error });
    api.restore();
  }
}

test("a valid answer from the backend is the catalog's decisions: no chapter list is read, one log line says so", async () => {
  const body = { ...API_DECISIONS, [WORLD_COPY.id]: { ...API_DECISIONS[WORLD_COPY.id], note: "a field the worker doesn't read" } };
  const { catalog, cacheControl, requests, chapterLists, logs } = await withCatalog({ duplicates: () => answer(body) }, async () => {
    // The pages follow the backend: the saga copy is noindex (the worker would point it at the kept saga), the world copy
    // and its chapter point at the kept world novel and its chapter (the worker would make it noindex).
    const saga = await call(novelUrl(SAGA_COPY));
    assert.equal(saga.headers.get("X-Robots-Tag"), "noindex, follow");
    assert.equal(canonical(await saga.text()), `${SITE}${novelUrl(SAGA_COPY)}`);
    const world = await call(novelUrl(WORLD_COPY));
    assert.equal(/noindex/.test(world.headers.get("X-Robots-Tag") || ""), false);
    assert.equal(canonical(await world.text()), `${SITE}${novelUrl(WORLD_KEPT)}`);
    const chapter = await call(novelUrl(WORLD_COPY, cid(8)));
    assert.equal(canonical(await chapter.text()), `${SITE}${novelUrl(WORLD_KEPT, cid(7))}`);
    assert.equal(world.headers.get("X-Sard-Partial"), null);
  });
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.equal(catalog.duplicatesComplete, true);
  assert.equal(cacheControl, "public, max-age=3600");
  assert.ok(requests.includes("/api/seo/duplicates"));
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(logs.log, ["catalog duplicates: api"]);
});

test("the sitemap the worker builds follows the backend's decisions too", async () => {
  await withCatalog({ duplicates: () => answer(API_DECISIONS) }, async () => {
    const xml = await (await call("/sitemap.xml")).text();
    const has = (path) => xml.includes(`<loc>${SITE}${path}</loc>`);
    assert.equal(has(novelUrl(SAGA_COPY)), false); // noindex
    assert.equal(has(novelUrl(SAGA_COPY, cid(4))), true); // its own chapters, no kept ones named
    assert.equal(has(novelUrl(WORLD_COPY)), false);
    assert.equal(has(novelUrl(WORLD_COPY, cid(8))), false); // points at the kept chapter
    assert.equal(has(novelUrl(WORLD_KEPT, cid(7))), true);
  });
});

test("ids in any case are lower-cased, and the copy still finds the kept novel and chapter", async () => {
  const { catalog, chapterLists, logs } = await withCatalog({ duplicates: () => answer(upper(API_DECISIONS)) }, async () => {
    assert.equal(canonical(await (await call(novelUrl(WORLD_COPY))).text()), `${SITE}${novelUrl(WORLD_KEPT)}`);
    assert.equal(canonical(await (await call(novelUrl(WORLD_COPY, cid(8)))).text()), `${SITE}${novelUrl(WORLD_KEPT, cid(7))}`);
    assert.equal((await call(novelUrl(SAGA_COPY))).headers.get("X-Robots-Tag"), "noindex, follow");
  });
  assert.notDeepEqual(upper(API_DECISIONS), API_DECISIONS);
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(logs.log, ["catalog duplicates: api"]);
});

test("an answer the backend marks partial makes the catalog partial: kept five minutes, its pages marked", async () => {
  const partial = () => answer(API_DECISIONS, { "Cache-Control": "public, max-age=300", "X-Sard-Partial": "1" });
  const { catalog, cacheControl } = await withCatalog({ duplicates: partial }, async () => {
    assert.equal((await call(novelUrl(SAGA_KEPT))).headers.get("X-Sard-Partial"), "1");
  });
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.equal(catalog.duplicatesComplete, false);
  assert.equal(catalog.complete, true);
  assert.equal(cacheControl, "public, max-age=300");
});

test("an empty object is a valid answer: no near-duplicates, and no chapter list read", async () => {
  const { catalog, chapterLists, logs } = await withCatalog({ duplicates: () => answer({}) }, async () => {
    assert.equal(canonical(await (await call(novelUrl(SAGA_COPY))).text()), `${SITE}${novelUrl(SAGA_COPY)}`);
  });
  assert.deepEqual(catalog.duplicates, {});
  assert.equal(catalog.duplicatesComplete, true);
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(logs.log, ["catalog duplicates: api"]);
});

test("without a valid answer the worker decides itself, as before, and logs why; one bad entry rejects the whole answer", async () => {
  const good = API_DECISIONS[WORLD_COPY.id];
  const withEntry = (entry, id = SAGA_COPY.id) => () => answer({ [WORLD_COPY.id]: good, [id]: entry });
  const malformed = (id) => `catalog duplicates: worker (/api/seo/duplicates answered a malformed entry ${JSON.stringify(id)})`;
  const cases = {
    "the API from before it (404)": { log: "catalog duplicates: worker (/api/seo/duplicates answered 404)" },
    "no sitemap yet (503)": {
      duplicates: () => Response.json({ code: "SitemapUnavailable" }, { status: 503, headers: { "Retry-After": "60" } }),
      log: "catalog duplicates: worker (/api/seo/duplicates answered 503)",
    },
    "a 500": { fail: 500, log: "catalog duplicates: worker (/api/seo/duplicates answered 500)" },
    "the request fails": { fail: 0, log: "catalog duplicates: worker (/api/seo/duplicates failed)" },
    "a 200 that isn't JSON": {
      duplicates: () => new Response("<!doctype html><title>سرد</title>", { headers: { "Content-Type": "text/html" } }),
      log: "catalog duplicates: worker (/api/seo/duplicates failed)",
    },
    "an array": { duplicates: () => answer([]), log: "catalog duplicates: worker (/api/seo/duplicates answered something other than an object)" },
    "null": { duplicates: () => answer(null), log: "catalog duplicates: worker (/api/seo/duplicates answered something other than an object)" },
    "a copy id that isn't a GUID": { duplicates: withEntry(good, "not-a-guid"), log: malformed("not-a-guid") },
    "an entry that isn't an object": { duplicates: withEntry("aaaa1000-0000-4000-8000-000000000000"), log: malformed(SAGA_COPY.id) },
    "a null entry": { duplicates: withEntry(null), log: malformed(SAGA_COPY.id) },
    "keep missing": { duplicates: withEntry({ same: false }), log: malformed(SAGA_COPY.id) },
    "keep not a GUID": { duplicates: withEntry({ keep: "ملحمة", same: false }), log: malformed(SAGA_COPY.id) },
    "keep not a string": { duplicates: withEntry({ keep: [SAGA_KEPT.id], same: false }), log: malformed(SAGA_COPY.id) },
    "same not a boolean": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: "true", chapters: { [cid(4)]: cid(1) } }),
      log: malformed(SAGA_COPY.id),
    },
    "same without chapters": { duplicates: withEntry({ keep: SAGA_KEPT.id, same: true }), log: malformed(SAGA_COPY.id) },
    "chapters not an object": { duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: [[cid(4), cid(1)]] }), log: malformed(SAGA_COPY.id) },
    "a kept chapter that isn't a string": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: { [cid(4)]: 1 } }),
      log: malformed(SAGA_COPY.id),
    },
    "a chapter id that isn't a GUID": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: { "chapter-4": cid(1) } }),
      log: malformed(SAGA_COPY.id),
    },
    "chapters on a copy that isn't the same": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: false, chapters: { [cid(4)]: cid(1) } }),
      log: malformed(SAGA_COPY.id),
    },
  };
  for (const [name, { duplicates, fail, log }] of Object.entries(cases)) {
    const options = { duplicates, fail: (path) => (fail !== undefined && path === "/api/seo/duplicates" ? fail : undefined) };
    const { catalog, chapterLists, logs } = await withCatalog(options, async () => {
      const saga = await call(novelUrl(SAGA_COPY));
      assert.equal(canonical(await saga.text()), `${SITE}${novelUrl(SAGA_KEPT)}`, name);
      assert.equal((await call(novelUrl(WORLD_COPY))).headers.get("X-Robots-Tag"), "noindex, follow", name);
    });
    // The worker's own decisions only (none of the backend's good entry), from the chapter lists it read.
    assert.deepEqual(catalog.duplicates, WORKER_DECISIONS, name);
    assert.equal(catalog.duplicatesComplete, true, name);
    assert.deepEqual(chapterLists, CHAPTER_LISTS, name);
    assert.deepEqual(logs.log, [log], name);
  }
});

test("a catalog build's requests: the novel list, the sitemap data and the decisions; the chapter lists only without them", async () => {
  const catalogRequests = (requests) =>
    requests.filter((r) => r.startsWith("/api/novel?") || r === "/api/seo/sitemap" || r === "/api/seo/duplicates" ||
      /^\/api\/novel\/[^/]+\/chapter$/.test(r)).sort();
  const fromApi = await withCatalog({ duplicates: () => answer(API_DECISIONS) });
  assert.deepEqual(catalogRequests(fromApi.requests), ["/api/novel?pageNumber=1&pageSize=1000", "/api/seo/duplicates", "/api/seo/sitemap"]);
  const fallback = await withCatalog({});
  assert.deepEqual(
    catalogRequests(fallback.requests),
    [...CHAPTER_LISTS, "/api/novel?pageNumber=1&pageSize=1000", "/api/seo/duplicates", "/api/seo/sitemap"].sort(),
  );
});
