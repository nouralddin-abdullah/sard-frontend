// SEO S5: P2-5 genre pages (the genre's complete novels and a sentence naming its most-read ones, first page only),
// P2-6 links between novels (every novel of the account up to 24, a deterministic fill so no novel with chapters is
// left with fewer than three links from other novels' pages, and links from chapter pages), and P3-11 covers on the
// site's own domain (/cdn/covers/) in crawler <img>s, Book.image and the sitemap's image entries.
import test from "node:test";
import assert from "node:assert/strict";
import { genreCompleteHeading, genreMostReadSentence } from "../../src/utils/seo.js";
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

test("a genre's first page lists its complete novels, most-read first: by status, and by «مكتملة» in the title", async () => {
  // Novels 1, 3, 5 are complete by status; novel 2 says «( مكتملة )» only in its title; novel 0 is the most read.
  const novels = genreNovels(10, { complete: (i) => [1, 3, 5].includes(i), title: (i) => (i === 2 ? `حكاية رقم ${i} ( مكتملة )` : `حكاية رقم ${i}`) });
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(genreCompleteHeading("فانتازيا"), "روايات فانتازيا مكتملة على سرد");
    const block = section(html, "روايات فانتازيا مكتملة على سرد");
    assert.ok(block, html);
    assert.deepEqual(hrefs(block), [1, 2, 3, 5].map((i) => `/novel/${novels[i].slug}`));
    // Covers from the site's own domain, the list's 320 px file.
    assert.ok(block.includes(`<img src="${siteCover(novels[1].id, 320)}"`), block);
    // One extra API call, on the first page only.
    assert.ok(api.apiRequests().some((r) => r.startsWith("/api/genre/fantasy/novels?") && r.includes("IsCompleted=true")));
    api.clear();
    // The page's structure stays: the intro, then the new blocks, then the list and the genres.
    const order = ["<h1>", "روايات فانتازيا مكتملة على سرد", "رواية في هذا النوع.", "تصفح حسب النوع"].map((s) => html.indexOf(s));
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.ok(order.every((i) => i >= 0));
  } finally { api.restore(); }
});

test("a genre's first page names its three most-read novels in a sentence that links them; page 2 has neither block", async () => {
  const novels = genreNovels(25, { complete: (i) => i === 4 });
  // The most read novel has no chapter (noindex): never named.
  novels[0] = { ...novels[0], chapters: [] };
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    const names = [1, 2, 3].map((i) => novels[i].title);
    const sentence = genreMostReadSentence("فانتازيا", names);
    assert.equal(sentence.text, "أكثر روايات فانتازيا قراءةً على سرد: «حكاية رقم 1» و«حكاية رقم 2» و«حكاية رقم 3».");
    const paragraph = html.match(/<p>أكثر روايات فانتازيا قراءةً على سرد: ([\s\S]*?)<\/p>/)?.[0];
    assert.ok(paragraph, html);
    assert.deepEqual(hrefs(paragraph), [1, 2, 3].map((i) => `/novel/${novels[i].slug}`));
    assert.equal(paragraph.replace(/<[^>]*>/g, ""), sentence.text);

    api.clear();
    const second = await (await call("/genre/fantasy?page=2")).text();
    assert.equal(second.includes("مكتملة على سرد</h2>"), false);
    assert.equal(second.includes("قراءةً على سرد"), false);
    assert.equal(api.apiRequests().some((r) => r.includes("IsCompleted")), false);
  } finally { api.restore(); }
});

test("no sentence for a genre with fewer than two read novels; no block without complete ones; a failed call is partial", async () => {
  const novels = genreNovels(3).map((n, i) => (i ? { ...n, totalViews: 0 } : n));
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(html.includes("قراءةً على سرد"), false);
    assert.equal(html.includes("مكتملة على سرد</h2>"), false);
  } finally { api.restore(); }

  const failing = fakeApi(genreNovels(3, { complete: () => true }), { fail: (path, search) => (search.includes("IsCompleted") ? 503 : undefined) });
  try {
    const response = await call("/genre/fantasy");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Sard-Partial"), "1");
    assert.equal(html.includes("مكتملة على سرد</h2>"), false);
  } finally { failing.restore(); }
});

test("same-account links: every other novel of the account, up to 24", async () => {
  const account = { userName: "uploader", displayName: "رافع" };
  const novels = genreNovels(27).map((n) => ({ ...n, author: account }));
  const api = fakeApi(novels);
  try {
    const html = await (await call(novelUrl(novels[0]))).text();
    const links = hrefs(section(html, "روايات أخرى نشرها رافع"));
    assert.equal(links.length, 24);
    assert.equal(new Set(links).size, 24);
    assert.equal(links.includes(`/novel/${novels[0].slug}`), false);
  } finally { api.restore(); }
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

test("chapter pages link the account's other novels and similar ones, three each, from the catalog (no extra API call)", async () => {
  const api = fakeApi(Object.values(NOVELS));
  const { revolution, sameAuthor, fantasy, mystery } = NOVELS;
  try {
    await call(novelUrl(revolution)); // the catalog is in the edge cache, as it usually is
    api.clear();
    const html = await (await call(novelUrl(revolution, revolution.chapters[0].id))).text();
    assert.deepEqual(hrefs(section(html, "روايات أخرى نشرها أوريل")), [`/novel/${sameAuthor.slug}`]);
    assert.deepEqual(hrefs(section(html, "روايات مشابهة")), [`/novel/${fantasy.slug}`, `/novel/${mystery.slug}`]);
    // The novel's own address and its chapters stay; the links come after the chapter's pager.
    assert.ok(html.indexOf("فهرس الفصول") < html.indexOf("روايات مشابهة"));
    assert.deepEqual(api.apiRequests().filter((r) => r === "/api/novel" || r.startsWith("/api/seo/") || r.startsWith("/api/genre")), []);
    // A title's status never shows in the links: the displayed title.
    const other = await (await call(novelUrl(sameAuthor, sameAuthor.chapters[0].id))).text();
    assert.ok(other.includes(`<a href="${novelUrl(revolution)}">ثورة في العالم المظلم</a>`));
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
