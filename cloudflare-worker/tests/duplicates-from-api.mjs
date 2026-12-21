// The novel catalog's near-duplicate decisions from the backend (GET /api/seo/duplicates: the decisions its sitemap was
// built with, near-duplicates.js's rule on the same data): taken whole when the answer is fresh, valid and still true of
// the catalog, so a catalog build reads no chapter list; otherwise (an API from before it, the backend's 503, an error, a
// stale answer, a body that isn't valid or no longer holds, even in one entry) the worker decides them itself as before,
// never a mix of the two. One log line per build says which.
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

// The pairs of near-duplicates.mjs. The worker finds the saga copy the same as the kept saga (its two chapters are the
// kept one's first two by title), the world copy near-empty (its one chapter's title is none of the kept one's), and
// another account's one-chapter namesake near-empty.
const SAGA_KEPT = novel("aaaa1000-0000-4000-8000-000000000000", "aaaa1-ملحمة-البحر-وحقيقة-الأرض", "ملحمة البحر وحقيقة الأرض", "Sailor",
  [[cid(1), "افتتاحية الجزء الرابع و الفصل الأول: ما وراء الأفق"], [cid(2), "الفصل الثاني: بحر الأسماء"], [cid(3), "الفصل الثالث: الجزيرة"]], "2026-08-02T21:28:37.898639");
const SAGA_COPY = novel("aaaa2000-0000-4000-8000-000000000000", "aaaa2-ملحمة-البحر-و-حقيقة-الأرض-🌊", "ملحمة البحر و حقيقة الأرض 🌊", "sailor",
  [[cid(4), "الجزء الرابع الفصل الأول: ما وراء الأفق"], [cid(5), "الجزء الرابع    الفصل الثاني: بحر الأسماء"]], "2026-07-24T17:14:02.767417");
const WORLD_KEPT = novel("bbbb1000-0000-4000-8000-000000000000", "bbbb1-في-عالم-ٱخر-", "في عالم ٱخر ", "Rose",
  [[cid(6), "«في عالمٍ آخر»"], [cid(7), "الباب الذي لم يكن موجوداً"]], "2026-09-17T18:44:47.3539438");
const WORLD_COPY = novel("bbbb2000-0000-4000-8000-000000000000", "bbbb2-في-عالم-ٱخر", "في عالم ٱخر", "Rose",
  [[cid(8), "نبدٱ من جديد"]], "2026-09-17T18:19:19.4887008");
const TITLE_KEPT = novel("cccc1000-0000-4000-8000-000000000000", "cccc1-الرسالة-الأخيرة", "الرسالة الأخيرة", "first",
  [[cid(9), "البداية"], [cid(10), "الطريق"], [cid(11), "النهاية"]], "2026-09-14T15:09:12");
const TITLE_OTHER = novel("cccc2000-0000-4000-8000-000000000000", "cccc2-الرسالة-الاخيرة", "الرسالة الاخيرة (مكتملة)", "second",
  [[cid(12), "مقدمة"]], "2026-09-14T15:24:24");
const ALL = [SAGA_KEPT, SAGA_COPY, WORLD_KEPT, WORLD_COPY, TITLE_KEPT, TITLE_OTHER];

/** ALL with one novel changed (since the backend's snapshot). */
const changed = (target, changes) => ALL.map((n) => (n === target ? { ...n, ...changes } : n));
const chaptersOf = (target, list) => list.map(([id, title]) => ({ id, title, paragraphs: target.chapters[0].paragraphs }));

// What the worker decides itself.
const WORKER_DECISIONS = {
  [SAGA_COPY.id]: { keep: SAGA_KEPT.id, same: true, chapters: { [cid(4)]: cid(1), [cid(5)]: cid(2) } },
  [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: false },
  [TITLE_OTHER.id]: { keep: TITLE_KEPT.id, same: false },
};
// What the backend answers in these tests: as true of the catalog as the worker's, but with other chapter matches (the
// part only the chapter lists tell), so a test can tell whose decisions a page follows: the saga copy isn't the same, the
// world copy is (its chapter the kept one's second).
const API_DECISIONS = {
  [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: true, chapters: { [cid(8)]: cid(7) } },
  [TITLE_OTHER.id]: { keep: TITLE_KEPT.id, same: false },
};
const CHAPTER_LISTS = [SAGA_KEPT, SAGA_COPY, WORLD_KEPT, WORLD_COPY].map((n) => `/api/novel/${n.id}/chapter`).sort();

const answer = (body, headers = {}) =>
  Response.json(body, { headers: { "Cache-Control": "public, max-age=3600", ...headers } });
const upper = (decisions) => Object.fromEntries(Object.entries(decisions).map(([copy, d]) => [copy.toUpperCase(), {
  ...d,
  keep: d.keep.toUpperCase(),
  ...(d.chapters ? { chapters: Object.fromEntries(Object.entries(d.chapters).map(([c, k]) => [c.toUpperCase(), k.toUpperCase()])) } : {}),
}]));

/**
 * Builds the catalog of `novels` (through a genre page, which reads it and no chapter list or sitemap data of its own)
 * with the fake API's options, then runs pages(api) on the warm catalog. Returns the catalog as stored at the edge, its
 * Cache-Control, the build's API requests and those that are chapter lists, and the catalog's log lines as
 * [console method, text].
 */
async function withCatalog(options, pages = async () => {}, novels = ALL) {
  const api = fakeApi(novels, options);
  const stored = new Map();
  const put = caches.default.put;
  caches.default.put = async (key, response) => {
    stored.set(key.url, response.clone());
    return put(key, response);
  };
  const lines = [];
  const saved = { log: console.log, warn: console.warn, error: console.error };
  for (const level of Object.keys(saved)) {
    console[level] = (...args) => {
      const line = args.join(" ");
      if (line.startsWith("catalog duplicates")) lines.push([level, line]);
    };
  }
  try {
    assert.equal((await call("/genre/mystery")).status, 200);
    const requests = api.apiRequests();
    const [, entry] = [...stored].find(([url]) => /\/__seo-worker\/novel-catalog-v\d+\.json$/.test(url));
    const result = {
      catalog: await entry.clone().json(),
      cacheControl: entry.headers.get("Cache-Control"),
      requests,
      chapterLists: requests.filter((r) => /^\/api\/novel\/[^/]+\/chapter$/.test(r)).sort(),
      lines,
    };
    await pages(api);
    return result;
  } finally {
    Object.assign(console, saved);
    api.restore();
  }
}

const API_LINE = [["log", "catalog duplicates: api"]];
const worker = (level, reason) => [[level, `catalog duplicates: worker (/api/seo/duplicates ${reason})`]];

test("a valid answer from the backend is the catalog's decisions: no chapter list is read, one log line says so", async () => {
  const body = { ...API_DECISIONS, [WORLD_COPY.id]: { ...API_DECISIONS[WORLD_COPY.id], note: "a field the worker doesn't read" } };
  const { catalog, cacheControl, requests, chapterLists, lines } = await withCatalog({ duplicates: () => answer(body) }, async () => {
    // The pages follow the backend: the saga copy is its own novel (the worker would point it at the kept saga), the
    // world copy and its chapter point at the kept world novel and its chapter (the worker would make it noindex), the
    // namesake is noindex.
    const saga = await call(novelUrl(SAGA_COPY));
    assert.equal(saga.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.equal(canonical(await saga.text()), `${SITE}${novelUrl(SAGA_COPY)}`);
    const world = await call(novelUrl(WORLD_COPY));
    assert.equal(/noindex/.test(world.headers.get("X-Robots-Tag") || ""), false);
    assert.equal(canonical(await world.text()), `${SITE}${novelUrl(WORLD_KEPT)}`);
    const chapter = await call(novelUrl(WORLD_COPY, cid(8)));
    assert.equal(canonical(await chapter.text()), `${SITE}${novelUrl(WORLD_KEPT, cid(7))}`);
    assert.equal((await call(novelUrl(TITLE_OTHER))).headers.get("X-Robots-Tag"), "noindex, follow");
    assert.equal(world.headers.get("X-Sard-Partial"), null);
  });
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.equal(catalog.duplicatesComplete, true);
  assert.equal(cacheControl, "public, max-age=3600");
  assert.ok(requests.includes("/api/seo/duplicates"));
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(lines, API_LINE);
});

test("the sitemap the worker builds follows the backend's decisions too", async () => {
  await withCatalog({ duplicates: () => answer(API_DECISIONS) }, async () => {
    const xml = await (await call("/sitemap.xml")).text();
    const has = (path) => xml.includes(`<loc>${SITE}${path}</loc>`);
    assert.equal(has(novelUrl(SAGA_COPY)), true); // not a copy here
    assert.equal(has(novelUrl(SAGA_COPY, cid(4))), true);
    assert.equal(has(novelUrl(WORLD_COPY)), false);
    assert.equal(has(novelUrl(WORLD_COPY, cid(8))), false); // points at the kept chapter
    assert.equal(has(novelUrl(WORLD_KEPT, cid(7))), true);
    assert.equal(has(novelUrl(TITLE_OTHER)), false); // noindex
    assert.equal(has(novelUrl(TITLE_OTHER, cid(12))), true);
  });
});

test("ids in any case are lower-cased, and the copy still finds the kept novel and chapter", async () => {
  const { catalog, chapterLists, lines } = await withCatalog({ duplicates: () => answer(upper(API_DECISIONS)) }, async () => {
    assert.equal(canonical(await (await call(novelUrl(WORLD_COPY))).text()), `${SITE}${novelUrl(WORLD_KEPT)}`);
    assert.equal(canonical(await (await call(novelUrl(WORLD_COPY, cid(8)))).text()), `${SITE}${novelUrl(WORLD_KEPT, cid(7))}`);
    assert.equal((await call(novelUrl(TITLE_OTHER))).headers.get("X-Robots-Tag"), "noindex, follow");
  });
  assert.notDeepEqual(upper(API_DECISIONS), API_DECISIONS);
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(lines, API_LINE);
});

test("an answer the backend marks partial makes the catalog partial: kept five minutes, its pages marked", async () => {
  const partial = () => answer(API_DECISIONS, { "Cache-Control": "public, max-age=300", "X-Sard-Partial": "1" });
  const { catalog, cacheControl, lines } = await withCatalog({ duplicates: partial }, async () => {
    assert.equal((await call(novelUrl(SAGA_KEPT))).headers.get("X-Sard-Partial"), "1");
  });
  assert.deepEqual(catalog.duplicates, API_DECISIONS);
  assert.equal(catalog.duplicatesComplete, false);
  assert.equal(catalog.complete, true);
  assert.equal(cacheControl, "public, max-age=300");
  assert.deepEqual(lines, API_LINE);
});

test("a stale answer (complete, but kept less than an hour: the backend's old copy while it rebuilds) is not taken", async () => {
  for (const cacheControl of ["public, max-age=300", "public, max-age=0"]) {
    const { catalog, chapterLists, lines } = await withCatalog({ duplicates: () => answer(API_DECISIONS, { "Cache-Control": cacheControl }) });
    assert.deepEqual(catalog.duplicates, WORKER_DECISIONS, cacheControl);
    assert.equal(catalog.duplicatesComplete, true, cacheControl);
    assert.deepEqual(chapterLists, CHAPTER_LISTS, cacheControl);
    assert.deepEqual(lines, worker("warn", `stale (${cacheControl.split(", ")[1]})`), cacheControl);
  }
  // Without a max-age (the backend always sends one) the answer is taken as fresh, as for the sitemap; a longer one too.
  for (const headers of [{}, { "Cache-Control": "public" }, { "Cache-Control": "public, max-age=86400" }]) {
    const { catalog, chapterLists, lines } = await withCatalog({ duplicates: () => Response.json(API_DECISIONS, { headers }) });
    assert.deepEqual(catalog.duplicates, API_DECISIONS, JSON.stringify(headers));
    assert.deepEqual(chapterLists, [], JSON.stringify(headers));
    assert.deepEqual(lines, API_LINE, JSON.stringify(headers));
  }
});

test("an empty object is a valid answer: no near-duplicates, and no chapter list read", async () => {
  const { catalog, chapterLists, lines } = await withCatalog({ duplicates: () => answer({}) }, async () => {
    assert.equal(canonical(await (await call(novelUrl(SAGA_COPY))).text()), `${SITE}${novelUrl(SAGA_COPY)}`);
  });
  assert.deepEqual(catalog.duplicates, {});
  assert.equal(catalog.duplicatesComplete, true);
  assert.deepEqual(chapterLists, []);
  assert.deepEqual(lines, API_LINE);
});

test("without a valid answer the worker decides itself, as before, and logs why; one bad entry rejects the whole answer", async () => {
  const good = API_DECISIONS[WORLD_COPY.id];
  const withEntry = (entry, id = SAGA_COPY.id) => () => answer({ [WORLD_COPY.id]: good, [id]: entry });
  const malformed = (id) => worker("error", `answered a malformed entry ${JSON.stringify(id)}`);
  const cases = {
    "the API from before it (404)": { lines: worker("warn", "answered 404") },
    "no sitemap yet (503)": {
      duplicates: () => Response.json({ code: "SitemapUnavailable" }, { status: 503, headers: { "Retry-After": "60" } }),
      lines: worker("warn", "answered 503"),
    },
    "a 500": { fail: 500, lines: worker("warn", "answered 500") },
    "the request fails": { fail: 0, lines: worker("warn", "failed") },
    "a 200 that isn't JSON": {
      duplicates: () => new Response("<!doctype html><title>سرد</title>", { headers: { "Content-Type": "text/html" } }),
      lines: worker("warn", "failed"),
    },
    "an array": { duplicates: () => answer([]), lines: worker("error", "answered something other than an object") },
    "null": { duplicates: () => answer(null), lines: worker("error", "answered something other than an object") },
    "a copy id that isn't a GUID": { duplicates: withEntry(good, "not-a-guid"), lines: malformed("not-a-guid") },
    "an entry that isn't an object": { duplicates: withEntry("aaaa1000-0000-4000-8000-000000000000"), lines: malformed(SAGA_COPY.id) },
    "a null entry": { duplicates: withEntry(null), lines: malformed(SAGA_COPY.id) },
    "keep missing": { duplicates: withEntry({ same: false }), lines: malformed(SAGA_COPY.id) },
    "keep not a GUID": { duplicates: withEntry({ keep: "ملحمة", same: false }), lines: malformed(SAGA_COPY.id) },
    "keep not a string": { duplicates: withEntry({ keep: [SAGA_KEPT.id], same: false }), lines: malformed(SAGA_COPY.id) },
    "same not a boolean": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: "true", chapters: { [cid(4)]: cid(1) } }),
      lines: malformed(SAGA_COPY.id),
    },
    "same without chapters": { duplicates: withEntry({ keep: SAGA_KEPT.id, same: true }), lines: malformed(SAGA_COPY.id) },
    "chapters not an object": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: [[cid(4), cid(1)]] }),
      lines: malformed(SAGA_COPY.id),
    },
    "a kept chapter that isn't a string": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: { [cid(4)]: 1 } }),
      lines: malformed(SAGA_COPY.id),
    },
    "a chapter id that isn't a GUID": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: true, chapters: { "chapter-4": cid(1) } }),
      lines: malformed(SAGA_COPY.id),
    },
    "chapters on a copy that isn't the same": {
      duplicates: withEntry({ keep: SAGA_KEPT.id, same: false, chapters: { [cid(4)]: cid(1) } }),
      lines: malformed(SAGA_COPY.id),
    },
  };
  for (const [name, { duplicates, fail, lines: expected }] of Object.entries(cases)) {
    const options = { duplicates, fail: (path) => (fail !== undefined && path === "/api/seo/duplicates" ? fail : undefined) };
    const { catalog, chapterLists, lines } = await withCatalog(options, async () => {
      const saga = await call(novelUrl(SAGA_COPY));
      assert.equal(canonical(await saga.text()), `${SITE}${novelUrl(SAGA_KEPT)}`, name);
      assert.equal((await call(novelUrl(WORLD_COPY))).headers.get("X-Robots-Tag"), "noindex, follow", name);
    });
    // The worker's own decisions only (none of the backend's good entry), from the chapter lists it read.
    assert.deepEqual(catalog.duplicates, WORKER_DECISIONS, name);
    assert.equal(catalog.duplicatesComplete, true, name);
    assert.deepEqual(chapterLists, CHAPTER_LISTS, name);
    assert.deepEqual(lines, expected, name);
  }
});

const KEPT_DRAFT = changed(WORLD_KEPT, { isDraft: true });
const KEPT_EMPTY = changed(WORLD_KEPT, { chapters: [] });
const KEPT_CHAPTER_GONE = changed(WORLD_KEPT, { chapters: chaptersOf(WORLD_KEPT, [[cid(6), "«في عالمٍ آخر»"], [cid(17), "الباب الذي لم يكن موجوداً"]]) });
const COPY_CHAPTER_ADDED = changed(WORLD_COPY, { chapters: chaptersOf(WORLD_COPY, [[cid(8), "نبدٱ من جديد"], [cid(18), "فصل جديد"]]) });
const COPY_EMPTY = changed(WORLD_COPY, { chapters: [] });
const NAMESAKE_GREW = changed(TITLE_OTHER, { chapters: chaptersOf(TITLE_OTHER, [[cid(12), "مقدمة"], [cid(13), "رحلة"]]) });

test("an answer that no longer holds on the catalog (the backend's is up to an hour older) is not taken", async () => {
  const outOfDate = (reason) => worker("error", `out of date: ${reason}`);
  const cases = {
    "the kept novel is a draft now": [KEPT_DRAFT, `${WORLD_COPY.id} keeps ${WORLD_KEPT.id}, which isn't in the novel list`],
    "the kept novel has no published chapter now": [KEPT_EMPTY, `${WORLD_COPY.id} keeps ${WORLD_KEPT.id}, which has no published chapter`],
    "a mapped kept chapter isn't published any more":
      [KEPT_CHAPTER_GONE, `${WORLD_COPY.id} maps a chapter to ${cid(7)}, which ${WORLD_KEPT.id} hasn't published`],
    "a chapter published in the copy since isn't mapped": [COPY_CHAPTER_ADDED, `${WORLD_COPY.id} has a published chapter ${cid(18)} it doesn't map`],
    "the same copy has no published chapter now": [COPY_EMPTY, `${WORLD_COPY.id} is the same as ${WORLD_KEPT.id} but has no published chapter`],
    "the near-empty copy has more chapters now": [NAMESAKE_GREW, `${TITLE_OTHER.id} isn't near-empty next to ${TITLE_KEPT.id} any more (2, 3 chapters)`],
  };
  for (const [name, [novels, reason]] of Object.entries(cases)) {
    const own = await withCatalog({}, undefined, novels);
    const { catalog, chapterLists, lines } = await withCatalog({ duplicates: () => answer(API_DECISIONS) }, undefined, novels);
    // Exactly what the worker decides on today's data, from the chapter lists it read.
    assert.deepEqual(catalog.duplicates, own.catalog.duplicates, name);
    assert.ok(chapterLists.length > 0, name);
    assert.deepEqual(chapterLists, own.chapterLists, name);
    assert.deepEqual(lines, outOfDate(reason), name);
  }
});

test("with an out-of-date answer the pages stay whole: no indexable orphan, no canonical to a noindex or missing page", async () => {
  const sitemapHas = async (path) => (await (await call("/sitemap.xml")).text()).includes(`<loc>${SITE}${path}</loc>`);
  const robots = async (path) => (await call(path)).headers.get("X-Robots-Tag");
  const canonicalOf = async (path) => canonical(await (await call(path)).text());
  const backend = { duplicates: () => answer(API_DECISIONS) };

  // The kept novel made a draft: the copy is a novel of its own again, indexable, in the sitemap and linked.
  await withCatalog(backend, async () => {
    assert.equal(await robots(novelUrl(WORLD_COPY)), "index, follow, max-image-preview:large");
    assert.equal(await canonicalOf(novelUrl(WORLD_COPY)), `${SITE}${novelUrl(WORLD_COPY)}`);
    assert.equal(await sitemapHas(novelUrl(WORLD_COPY)), true);
    assert.equal(await sitemapHas(novelUrl(WORLD_COPY, cid(8))), true);
  }, KEPT_DRAFT);
  // The kept novel without chapters (noindex): the copy doesn't point at it.
  await withCatalog(backend, async () => {
    assert.equal(await robots(novelUrl(WORLD_KEPT)), "noindex, follow");
    assert.equal(await canonicalOf(novelUrl(WORLD_COPY)), `${SITE}${novelUrl(WORLD_COPY)}`);
  }, KEPT_EMPTY);
  // The kept chapter gone: the copy's chapter doesn't point at a missing page.
  await withCatalog(backend, async () => {
    assert.equal((await call(novelUrl(WORLD_KEPT, cid(7)))).status, 404);
    assert.equal(await canonicalOf(novelUrl(WORLD_COPY, cid(8))), `${SITE}${novelUrl(WORLD_COPY, cid(8))}`);
  }, KEPT_CHAPTER_GONE);
  // A chapter added to the copy: the copy isn't pointed at the kept novel while that chapter is indexable on its own.
  await withCatalog(backend, async () => {
    assert.equal(await canonicalOf(novelUrl(WORLD_COPY)), `${SITE}${novelUrl(WORLD_COPY)}`);
    assert.equal(await canonicalOf(novelUrl(WORLD_COPY, cid(18))), `${SITE}${novelUrl(WORLD_COPY, cid(18))}`);
    assert.equal(await sitemapHas(novelUrl(WORLD_COPY, cid(18))), true);
  }, COPY_CHAPTER_ADDED);
});

test("what no page reads is left as it is: a copy no longer public, a mapped copy chapter no longer published, chapters: null", async () => {
  // The copy made a draft: its decision is left out, the rest is the backend's.
  const draft = await withCatalog({ duplicates: () => answer(API_DECISIONS) }, undefined, changed(WORLD_COPY, { isDraft: true }));
  assert.deepEqual(draft.catalog.duplicates, { [TITLE_OTHER.id]: API_DECISIONS[TITLE_OTHER.id] });
  assert.deepEqual(draft.chapterLists, []);
  assert.deepEqual(draft.lines, API_LINE);

  // A copy chapter the mapping names but the copy no longer publishes: its page isn't served or listed.
  const mapped = { ...API_DECISIONS, [WORLD_COPY.id]: { ...API_DECISIONS[WORLD_COPY.id], chapters: { [cid(8)]: cid(7), [cid(28)]: cid(6) } } };
  const unpublished = await withCatalog({ duplicates: () => answer(mapped) });
  assert.deepEqual(unpublished.catalog.duplicates, mapped);
  assert.deepEqual(unpublished.lines, API_LINE);

  // chapters: null on a copy that isn't the same is no chapters.
  const nulls = await withCatalog({ duplicates: () => answer({ ...API_DECISIONS, [TITLE_OTHER.id]: { ...API_DECISIONS[TITLE_OTHER.id], chapters: null } }) });
  assert.deepEqual(nulls.catalog.duplicates, API_DECISIONS);
  assert.deepEqual(nulls.lines, API_LINE);
});

test("without the sitemap data the answer can't be checked: the worker decides (and the catalog is partial)", async () => {
  const { catalog, lines } = await withCatalog({
    duplicates: () => answer(API_DECISIONS),
    fail: (path) => (path === "/api/seo/sitemap" ? 500 : undefined),
  });
  assert.deepEqual(catalog.duplicates, {}); // no chapter counts: nothing to decide
  assert.equal(catalog.complete, false);
  assert.deepEqual(lines, worker("warn", "unchecked: no sitemap data to check it against"));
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
