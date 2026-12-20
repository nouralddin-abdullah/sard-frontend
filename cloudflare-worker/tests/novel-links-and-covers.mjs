// SEO S5: P2-6 links between novel pages (every other novel of the account up to 24, a deterministic fill so no novel
// with chapters is left with fewer than three links from other novels' pages, planned once with the cached novel list:
// novel-links.js) and P3-11 covers on the site's own domain (/cdn/covers/) in crawler <img>s, Book.image and the
// sitemap's image entries. Genre pages and chapter pages show no link block the app doesn't show (no crawler-only
// content): those come back together with the app's own blocks.
import test from "node:test";
import assert from "node:assert/strict";
import { COVER_BUCKET_ORIGIN } from "../../src/utils/cover-image.js";
import { NOVELS, SITE, call, fakeApi, jsonLd, novelUrl } from "./helpers/fake-api.mjs";

const FANTASY = { slug: "fantasy", name: "Fantasy" };
const ROMANCE = { slug: "romance", name: "Romance" };
const text = (orderIndex, content) => ({ orderIndex, content, contentType: "text" });
const bucketCover = (id, width = 960) => `${COVER_BUCKET_ORIGIN}/novel-covers/${id}/0123456789abcdef0123456789abcdef/${width}.webp`;
const siteCover = (id, width = 960) => `${SITE}/cdn/covers/novel-covers/${id}/0123456789abcdef0123456789abcdef/${width}.webp`;

/** n novels of a genre, most-read first (the order given), each with a chapter, a cover in the bucket and its views. */
const genreNovels = (count, { genre = FANTASY, prefix = "a1", complete = () => false, title = (i) => `حكاية رقم ${i}` } = {}) =>
  Array.from({ length: count }, (_, i) => {
    const n = String(i).padStart(2, "0");
    const id = `${prefix}${n}0000-0000-4000-8000-000000000000`;
    return {
      id, slug: `${prefix}${n}0-${genre.slug}-${n}`, title: title(i), status: complete(i) ? "Completed" : "Ongoing",
      summary: "ملخص.", totalViews: 1000 - i * 10, coverImageUrl: bucketCover(id),
      author: { userName: `writer_${prefix}${n}`, displayName: `كاتب ${n}` }, genresList: [genre],
      chapters: [{ id: `${prefix}${n}cccc-0000-4000-8000-000000000001`, title: "فصل", paragraphs: [text(0, "نص")] }],
    };
  });

const SIX_PLUS_TWO = 8; // «روايات مشابهة»: six, and at most two added by the fill
const section = (html, heading) => html.match(new RegExp(`<h2>${heading}</h2>\\s*<ul>([\\s\\S]*?)</ul>`))?.[1] ?? null;
const hrefs = (part) => [...(part ?? "").matchAll(/href="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));

test("same-account links: every other novel of the account, up to 24; past that a different 24 on each page", async () => {
  const account = { userName: "uploader", displayName: "رافع" };
  const small = genreNovels(21, { prefix: "f6" }).map((n) => ({ ...n, author: account }));
  const api = fakeApi(small);
  try {
    const html = await (await call(novelUrl(small[0]))).text();
    // All 20 others, in the list's order.
    assert.deepEqual(hrefs(section(html, "روايات أخرى نشرها رافع")), small.slice(1).map((n) => `/novel/${n.slug}`));
  } finally { api.restore(); }

  const big = genreNovels(31).map((n) => ({ ...n, author: account }));
  const many = fakeApi(big);
  try {
    const shown = new Set();
    const lists = [];
    for (const novel of big.slice(0, 6)) {
      const links = hrefs(section(await (await call(novelUrl(novel))).text(), "روايات أخرى نشرها رافع"));
      assert.equal(links.length, 24);
      assert.equal(new Set(links).size, 24);
      assert.equal(links.includes(`/novel/${novel.slug}`), false);
      // In the list's order.
      const order = links.map((h) => big.findIndex((n) => `/novel/${n.slug}` === h));
      assert.deepEqual([...order].sort((a, b) => a - b), order);
      links.forEach((h) => shown.add(h));
      lists.push(links.join());
    }
    assert.ok(new Set(lists).size > 1, "different pages leave out different novels");
    assert.ok(shown.size > 25);
  } finally { many.restore(); }
});

test("every novel with chapters gets at least three links from other novels' pages where novels of its genres exist", async () => {
  // Ten romance novels whose «روايات مشابهة» (six each) are spread by the seeded order; whatever that order leaves under
  // three is filled. One fantasy novel alone in its genre has no similar novel to be linked from: nothing to fill.
  const romance = genreNovels(10, { genre: ROMANCE, prefix: "b2" });
  const alone = genreNovels(1, { prefix: "c3" });
  const api = fakeApi([...romance, ...alone]);
  try {
    const inbound = new Map(romance.map((n) => [n.slug, new Set()]));
    const extra = [];
    for (const novel of romance) {
      const html = await (await call(novelUrl(novel))).text();
      const similar = hrefs(section(html, "روايات مشابهة")).map((h) => h.slice("/novel/".length));
      assert.ok(similar.length >= 6 && similar.length <= 8, `${novel.slug}: ${similar.length}`);
      if (similar.length > 6) extra.push(novel.slug);
      for (const target of similar) inbound.get(target).add(novel.slug);
      // The same links on every render.
      assert.equal((await (await call(novelUrl(novel))).text()).match(/<h2>روايات مشابهة<\/h2>[\s\S]*?<\/ul>/)[0], html.match(/<h2>روايات مشابهة<\/h2>[\s\S]*?<\/ul>/)[0]);
    }
    for (const [slug, sources] of inbound) assert.ok(sources.size >= 3, `${slug}: ${sources.size}`);
    const lone = await (await call(novelUrl(alone[0]))).text();
    assert.equal(section(lone, "روايات مشابهة"), null);
  } finally { api.restore(); }
});

test("a novel the usual picks leave without links is added to pages of its genre, at most two more on a page", async () => {
  // Nine romance novels that are also horror pick six romance novels each (the main genre first), so a novel that is
  // horror only is never among them: the fill adds it to three of their pages.
  const HORROR = { slug: "horror", name: "Horror" };
  const mixed = genreNovels(9, { genre: ROMANCE, prefix: "d4" }).map((n) => ({ ...n, genresList: [ROMANCE, HORROR] }));
  const [horrorOnly] = genreNovels(1, { genre: HORROR, prefix: "e5" });
  const api = fakeApi([...mixed, horrorOnly]);
  try {
    const sources = [];
    for (const novel of mixed) {
      const html = await (await call(novelUrl(novel))).text();
      const similar = hrefs(section(html, "روايات مشابهة"));
      assert.ok(similar.length <= SIX_PLUS_TWO, `${novel.slug}: ${similar.length}`);
      if (similar.includes(`/novel/${horrorOnly.slug}`)) sources.push(novel.slug);
    }
    assert.equal(sources.length, 3, sources.join(", "));
    // Its own page links back to novels of its genre as before.
    assert.ok(hrefs(section(await (await call(novelUrl(horrorOnly))).text(), "روايات مشابهة")).length > 0);
  } finally { api.restore(); }
});

test("no crawler-only link blocks: genre pages and chapter pages are as the app shows them", async () => {
  const novels = genreNovels(25, { complete: (i) => i % 3 === 0 });
  const api = fakeApi([...novels, ...Object.values(NOVELS)]);
  const { revolution } = NOVELS;
  try {
    const genre = await (await call("/genre/fantasy")).text();
    assert.equal(genre.includes("مكتملة على سرد"), false);
    assert.equal(genre.includes("قراءةً على سرد"), false);
    assert.equal(api.apiRequests().some((r) => r.includes("IsCompleted")), false);
    const chapter = await (await call(novelUrl(revolution, revolution.chapters[0].id))).text();
    assert.equal(chapter.includes("روايات مشابهة"), false);
    assert.equal(chapter.includes("روايات أخرى نشرها"), false);
    // The chapter page links its own novel and chapters only (and the shared header and footer).
    const main = chapter.match(/<main>([\s\S]*?)<\/main>/)[1];
    const otherNovels = hrefs(main).filter((h) => h.startsWith("/novel/") && !h.startsWith(`/novel/${revolution.slug}`));
    assert.deepEqual(otherNovels, []);
  } finally { api.restore(); }
});

test("the links are planned once with the cached novel list; a novel outside the plan gets its usual links", async () => {
  const novels = genreNovels(12);
  const api = fakeApi([...novels, { ...NOVELS.empty, genresList: [FANTASY] }]);
  try {
    const first = await (await call(novelUrl(novels[0]))).text();
    const catalog = await (await caches.default.match(new Request(`${SITE}/__seo-worker/novel-catalog-v4.json`))).json();
    const entry = catalog.novels.find((n) => n.id === novels[0].id);
    assert.equal(entry.links.length, 2);
    assert.deepEqual(hrefs(section(first, "روايات مشابهة")), entry.links[1].map((i) => `/novel/${catalog.novels[i].slug}`));
    // A novel without chapters is in no plan (nobody links it) but still links similar novels from its own page.
    assert.equal(catalog.novels.find((n) => n.id === NOVELS.empty.id).links, undefined);
    const empty = await (await call(novelUrl(NOVELS.empty))).text();
    assert.equal(hrefs(section(empty, "روايات مشابهة")).length, 6);
  } finally { api.restore(); }
});

test("covers on the site's own domain: list and novel <img>, Book.image and the sitemap; legacy covers as stored", async () => {
  const revolution = { ...NOVELS.revolution, coverImageUrl: bucketCover(NOVELS.revolution.id) };
  const legacyUrl = `${COVER_BUCKET_ORIGIN}/covers/ممالك النار.jpg`;
  const fantasy = { ...NOVELS.fantasy, coverImageUrl: legacyUrl };
  const api = fakeApi([revolution, fantasy, NOVELS.mystery]);
  try {
    const home = await (await call("/")).text();
    assert.ok(home.includes(`<img src="${siteCover(revolution.id, 320)}"`), "home thumbnail");
    assert.ok(home.includes(`<img src="${COVER_BUCKET_ORIGIN}/covers/${encodeURIComponent("ممالك النار.jpg")}"`), "a legacy cover stays in the bucket");
    assert.equal(home.includes(`${COVER_BUCKET_ORIGIN}/novel-covers/`), false);

    const page = await (await call(novelUrl(revolution))).text();
    assert.ok(page.includes(`<img src="${siteCover(revolution.id)}" alt="غلاف رواية ثورة في العالم المظلم" width="320" height="480">`));
    const book = jsonLd(page).find((block) => block["@type"] === "Book");
    assert.equal(book.image, siteCover(revolution.id));
    // The share image stays the worker's /api/og route (a 1200x630 JPEG for link previews).
    assert.ok(page.includes(`<meta property="og:image" content="${SITE}/api/og/novel/${encodeURIComponent(revolution.slug)}?v=0123456789abcdef0123456789abcdef">`));

    const sitemap = await (await call("/sitemap.xml")).text();
    assert.ok(sitemap.includes(`<image:image><image:loc>${siteCover(revolution.id)}</image:loc></image:image>`));
    assert.equal(sitemap.includes(`${COVER_BUCKET_ORIGIN}/novel-covers/`), false);
  } finally { api.restore(); }
});
