// SEO S6: the blocks the app shows too, on crawler pages. Genre pages: the sentence naming the genre's most read
// novels (page 1), «أحدث روايات …», and «روايات … مكتملة على سرد» (page 1 of a view not filtered by status, one request,
// less the novels listed). Chapter pages: the reader's «روايات مشابهة» (its two requests, kept an hour per novel, and its
// rule). Novel pages: «آخر تحديث» (the newest chapter, UTC day). Every page: the footer's «تابعنا» row; /about: the line
// that links the same accounts. The wiki's h1 names the novel.
import test from "node:test";
import assert from "node:assert/strict";
import { SOCIAL_ACCOUNTS } from "../../src/constants/social.js";
import { GENRE_PAGES } from "../../src/content/genre-pages.js";
import {
  CHAPTER_SIMILAR_LINKS,
  GENRE_COMPLETE_LINKS,
  chapterSimilarNovels,
  authorWorksPath,
  chapterSimilarShelf,
  completeNotListed,
  genreCompleteHeading,
  genreCompleteQuery,
  genreMostRead,
  genrePageIntro,
  recommendationsPath,
  wikiHeading,
} from "../../src/utils/seo.js";
import { apiAnswer } from "../../tests/visual/fixtures/api.js";
import { NOVEL, NOVEL_CHAPTER } from "../../tests/visual/fixtures/reader.js";
import { NOVELS, SITE, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

const FANTASY = { slug: "fantasy", name: "Fantasy" };
const text = (orderIndex, content) => ({ orderIndex, content, contentType: "text" });
const bucketCover = (id) => `https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/novel-covers/${id}/0123456789abcdef0123456789abcdef/960.webp`;

/** n fantasy novels, most read first (the order given), every third complete, each with a chapter and a cover. */
const genreNovels = (count, { complete = (i) => i % 3 === 0, views = (i) => 1000 - i * 10, title = (i) => `حكاية رقم ${i}` } = {}) =>
  Array.from({ length: count }, (_, i) => {
    const n = String(i).padStart(2, "0");
    const id = `a1${n}0000-0000-4000-8000-000000000000`;
    return {
      id, slug: `a1${n}0-fantasy-${n}`, title: title(i), status: complete(i) ? "Completed" : "Ongoing",
      summary: "ملخص.", totalViews: views(i), coverImageUrl: bucketCover(id), createdAt: `2026-02-${String(i + 1).padStart(2, "0")}T00:00:00`,
      author: { userName: `writer_a1${n}`, displayName: `كاتب ${n}` }, genresList: [FANTASY],
      chapters: [{ id: `a1${n}cccc-0000-4000-8000-000000000001`, title: "فصل", paragraphs: [text(0, "نص")] }],
    };
  });

const sectionOf = (html, heading) => html.match(new RegExp(`<h2>${heading}</h2>\\s*<ul>([\\s\\S]*?)</ul>`))?.[1] ?? null;
const hrefs = (part) => [...(part ?? "").matchAll(/href="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
const COMPLETE_REQUEST = "/api/genre/fantasy/novels?PageNumber=1&PageSize=28&Sorting=popular&IsCompleted=true";

test("a genre's first page lists eight complete novels it doesn't list already, most read first, with covers, from one request", async () => {
  // 60 novels, every third complete: page 1 lists 0-19 (with six complete ones), the request brings the 20 complete.
  const novels = genreNovels(60, { title: (i) => (i === 21 ? "حكاية رقم 21 (مكتملة)" : `حكاية رقم ${i}`) });
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(genreCompleteHeading("فانتازيا"), "روايات فانتازيا مكتملة على سرد");
    assert.equal(`/api/genre/fantasy/novels?${genreCompleteQuery()}`, COMPLETE_REQUEST);
    const section = sectionOf(html, "روايات فانتازيا مكتملة على سرد");
    assert.ok(section, "the section is there");
    // The first eight complete novels as the API orders them by reads, past those page 1 lists: 21, 24, ... 42.
    const complete = novels.filter((n) => n.status === "Completed");
    const expected = complete.filter((n) => novels.indexOf(n) >= 20).slice(0, GENRE_COMPLETE_LINKS);
    assert.deepEqual(hrefs(section), expected.map((n) => `/novel/${n.slug}`));
    assert.deepEqual(completeNotListed(complete, novels.slice(0, 20)), expected);
    // None of them is in the page's list.
    const list = hrefs(html.match(/<ol start="1">([\s\S]*?)<\/ol>/)[1]);
    assert.equal(hrefs(section).some((href) => list.includes(href)), false);
    // Covers from the site's own domain, and the displayed title (no «(مكتملة)» the author typed into it).
    assert.ok(section.includes(`<img src="${SITE}/cdn/covers/novel-covers/${novels[21].id}/0123456789abcdef0123456789abcdef/320.webp"`));
    assert.ok(section.includes('alt="غلاف رواية حكاية رقم 21"'));
    assert.ok(section.includes(">حكاية رقم 21</a>"));
    assert.deepEqual(api.apiRequests().filter((r) => r.includes("IsCompleted")), [COMPLETE_REQUEST]);

    // Warm (the catalog and covers cached): the page's requests are its list, the genres and the complete novels. A view
    // sorted otherwise (not filtered by status) shows them, as the app; so does a `completed` the app doesn't read.
    for (const view of ["?sorting=newest", "?completed=yes"]) {
      api.clear();
      const page = await (await call(`/genre/fantasy${view}`)).text();
      assert.ok(page.includes("مكتملة على سرد"), view);
      assert.deepEqual(api.apiRequests(), [
        "/api/genre/fantasy/novels?PageNumber=1&PageSize=20&Sorting=popular",
        "/api/genre",
        COMPLETE_REQUEST,
      ]);
    }

    // Page 2 and the views filtered by status (?completed=true or false) have none, as the app, and don't ask.
    for (const view of ["?page=2", "?completed=true", "?completed=false", "?sorting=newest&completed=true"]) {
      api.clear();
      const page = await (await call(`/genre/fantasy${view}`)).text();
      assert.equal(page.includes("مكتملة على سرد"), false, view);
      assert.equal(api.apiRequests().some((r) => r.includes("IsCompleted")), false, view);
    }
  } finally { api.restore(); }
});

test("fewer complete novels than eight once the listed ones are left out: those; all listed: no section", async () => {
  // 30 novels, every third complete: the request brings 10 (0, 3, ... 27), page 1 lists seven of them.
  const some = fakeApi(genreNovels(30));
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.deepEqual(hrefs(sectionOf(html, "روايات فانتازيا مكتملة على سرد")), ["/novel/a1210-fantasy-21", "/novel/a1240-fantasy-24", "/novel/a1270-fantasy-27"]);
  } finally { some.restore(); }
  // Every complete novel is on page 1: no section (and the page stays an hour: nothing failed).
  const listed = fakeApi(genreNovels(18));
  try {
    const response = await call("/genre/fantasy");
    assert.equal((await response.text()).includes("مكتملة على سرد"), false);
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600");
  } finally { listed.restore(); }
  assert.deepEqual(completeNotListed(null, []), []);
  assert.deepEqual(completeNotListed([{ id: "A", slug: "a" }, { id: "b" }, { id: "C", slug: "c" }], [{ id: "a" }]), [{ id: "C", slug: "c" }]);
});

test("no complete novels, no section; the request failing leaves the section out and the page short-lived", async () => {
  const none = fakeApi(genreNovels(5, { complete: () => false }));
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(html.includes("مكتملة على سرد"), false);
  } finally { none.restore(); }

  const failing = fakeApi(genreNovels(5), { fail: (path, search) => (search.includes("IsCompleted") ? 500 : undefined) });
  try {
    const response = await call("/genre/fantasy");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(html.includes("مكتملة على سرد"), false);
    assert.ok(html.includes("<h1>روايات فانتازيا</h1>"));
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  } finally { failing.restore(); }
});

test("a genre's first page names its three most read novels after its intro, from the page's own list", async () => {
  // Novel 1 has no reads yet: it isn't «most read», the next one is named instead.
  const novels = genreNovels(25, { views: (i) => (i === 1 ? 0 : 1000 - i * 10), title: (i) => (i === 0 ? "حكاية رقم 0 ( مكتملة )" : `حكاية رقم ${i}`) });
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    const sentence = `<p>أكثر روايات فانتازيا قراءة على سرد: «<a href="/novel/${encodeURIComponent(novels[0].slug)}">حكاية رقم 0</a>» و«<a href="/novel/${encodeURIComponent(novels[2].slug)}">حكاية رقم 2</a>» و«<a href="/novel/${encodeURIComponent(novels[3].slug)}">حكاية رقم 3</a>».</p>`;
    assert.ok(html.includes(sentence), "the sentence, with links");
    // Right after the intro.
    const intro = `<p>${genrePageIntro("فانتازيا")}</p>`;
    assert.ok(html.indexOf(intro) > 0 && html.indexOf(sentence) > html.indexOf(intro));
    // The genre's own text names no novel: the sentence is made from live data.
    for (const texts of Object.values(GENRE_PAGES)) {
      for (const value of Object.values(texts)) assert.equal(/قراءة على سرد:|<a|\/novel\//.test(value), false, value);
    }
    assert.equal(genrePageIntro("فانتازيا").includes("حكاية رقم"), false);
    // Not on page 2.
    const page2 = await (await call("/genre/fantasy?page=2")).text();
    assert.equal(page2.includes("قراءة على سرد:"), false);
  } finally { api.restore(); }

  // A much-read novel whose chapters are gone (noindex, nothing to read): the list keeps it, as the API orders it, and
  // the sentence names the next one. The genre list doesn't send the count (as on production): the catalog knows it.
  const unread = genreNovels(5).map((n, i) => ({ ...n, chapterCount: undefined, ...(i === 1 ? { chapters: [] } : {}) }));
  const named = (html) => hrefs(html.match(/<p>أكثر روايات فانتازيا قراءة على سرد: (.*?)\.<\/p>/)[1]);
  const listed = (html) => hrefs(html.match(/<ol start="1">([\s\S]*?)<\/ol>/)[1]).filter((href) => href.startsWith("/novel/"));
  const all = unread.map((n) => `/novel/${n.slug}`);
  const withCatalog = fakeApi(unread);
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.deepEqual(named(html), [all[0], all[2], all[3]]);
    assert.deepEqual(listed(html), all);
  } finally { withCatalog.restore(); }
  // The chapters can't be read: the page is made as before, and kept for five minutes only.
  const without = fakeApi(unread, { fail: (path) => (path === "/api/seo/sitemap" ? 500 : undefined) });
  try {
    const response = await call("/genre/fantasy");
    assert.deepEqual(named(await response.text()), all.slice(0, 3));
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  } finally { without.restore(); }
  assert.equal(genreMostRead("فانتازيا", [{ slug: "a", title: "أ", totalViews: 0 }]), null);
  assert.deepEqual(genreMostRead("فانتازيا", [{ slug: "a", title: "أ", totalViews: 3 }]).novels, [{ slug: "a", title: "أ" }]);
});

const RECOMMENDED = 12; // what the reader asks for (RECOMMENDATIONS)
const AUTHOR = { id: "a7a7a7a7-0000-4000-8000-000000000000", userName: "writer_a7", displayName: "كاتبة الرواية" };

/** A novel of 8 chapters by AUTHOR, two more of hers, and others; the recommendations as the API ranks them. */
const similarSite = () => {
  const novels = genreNovels(16, { complete: () => false });
  const reader = novels[0];
  reader.author = AUTHOR;
  novels[5].author = AUTHOR;
  novels[9].author = AUTHOR;
  reader.chapters = Array.from({ length: 8 }, (_, c) => ({
    id: `a100cccc-0000-4000-8000-00000000000${c}`, title: `الفصل ${c + 1}`, paragraphs: [text(0, "نص الفصل.")],
  }));
  const item = (n, extra = {}) => ({
    id: n.id, title: n.title, slug: n.slug, coverImageUrl: n.coverImageUrl, summary: n.summary, status: n.status,
    totalViews: n.totalViews, chapterCount: n.chapters.length, similarityScore: 3, ...extra,
  });
  // Not in the list's order; one of hers (left out), one without chapters, a draft and one without a title (not
  // readable: left out), then the rest, more than the reader asks for.
  const recommendations = [
    item(novels[12]), item(novels[5]), item(novels[3]), item(novels[7], { chapterCount: 0 }), item(novels[14]),
    item(novels[2], { isDraft: true }), item(novels[11], { title: " " }), item(novels[1]), item(novels[8]),
    item(novels[13]), item(novels[4]), item(novels[6]), item(novels[10]), item(novels[15]),
  ];
  return { novels, reader, recommendations };
};
const SIMILAR_KEY = (novel) => `${SITE}/__seo-worker/chapter-similar-v1/${novel.id}/${AUTHOR.id}`;

test("a chapter ends with the reader's «روايات مشابهة»: the recommendations less the account's novels, picked by the chapter", async () => {
  const { novels, reader, recommendations } = similarSite();
  const api = fakeApi(novels, { recommendations: () => recommendations });
  try {
    await call(novelUrl(reader)); // the catalog, cached
    const works = (await (await fetch(`https://api.test/api/myworks/user/${AUTHOR.id}`)).json()).items;
    const asked = recommendations.slice(0, RECOMMENDED);
    const picked = new Set();
    for (const [index, chapter] of reader.chapters.entries()) {
      api.clear();
      const html = await (await call(novelUrl(reader, chapter.id))).text();
      const links = hrefs(sectionOf(html, "روايات مشابهة"));
      // The app's rule over the app's answers (ReaderSimilarNovels calls the same helper).
      const app = chapterSimilarShelf({ recommendations: asked, works, novel: { ...reader, chapterCount: 8 }, chapterId: chapter.id });
      assert.deepEqual(links, app.map((n) => `/novel/${n.slug}`));
      assert.equal(links.length, CHAPTER_SIMILAR_LINKS);
      // Never the novel, the account's novels, or one that isn't readable.
      for (const left of [reader, novels[5], novels[9], novels[7], novels[2], novels[11]]) {
        assert.equal(links.includes(`/novel/${left.slug}`), false, left.slug);
      }
      links.forEach((link) => picked.add(link));
      // After the chapter text and its navigation, inside <main>.
      assert.ok(html.indexOf("روايات مشابهة") > html.indexOf("فهرس الفصول"));
      assert.ok(html.indexOf("روايات مشابهة") < html.indexOf("</main>"));
      // The reader's two requests on the first chapter (with its query), kept for the others.
      assert.deepEqual(api.apiRequests(), [
        `/api/novel/${reader.slug}`,
        `/api/novel/${reader.id}/chapter/${chapter.id}`,
        `/api/novel/${reader.id}/chapter`,
        ...(index === 0 ? [`/api/novel/${reader.id}/recommendations?count=12`, `/api/myworks/user/${AUTHOR.id}?pageNumber=1&pageSize=50`] : []),
      ]);
    }
    // The six of the novel page's shelf, spread over the chapters.
    assert.ok(picked.size > CHAPTER_SIMILAR_LINKS, `${picked.size} novels linked over 8 chapters`);
    assert.deepEqual([...picked].sort(), [novels[12], novels[3], novels[14], novels[1], novels[8], novels[13]].map((n) => `/novel/${n.slug}`).sort());
  } finally { api.restore(); }
});

test("the reader's answers are kept an hour per novel, with only what the block needs", async () => {
  const { novels, reader, recommendations } = similarSite();
  const api = fakeApi(novels, { recommendations: () => recommendations });
  try {
    const response = await call(novelUrl(reader, reader.chapters[0].id));
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600"); // a whole page
    const kept = await caches.default.match(new Request(SIMILAR_KEY(reader)));
    assert.ok(kept, "kept at the edge under the versioned key");
    assert.equal(kept.headers.get("Cache-Control"), "public, max-age=3600");
    const source = await kept.json();
    assert.deepEqual(Object.keys(source).sort(), ["recommendations", "works"]);
    assert.equal(source.recommendations.length, RECOMMENDED);
    assert.deepEqual(source.recommendations[0], { id: novels[12].id, slug: novels[12].slug, title: novels[12].title, chapterCount: 1 });
    assert.deepEqual(source.recommendations[5], { id: novels[2].id, slug: novels[2].slug, title: novels[2].title, chapterCount: 1, isDraft: true });
    assert.deepEqual(source.works.map((n) => n.id).sort(), [reader.id, novels[5].id, novels[9].id].sort());
    // Another novel has its own entry; a novel without an author id asks for no account's novels.
    const other = novels[3];
    api.clear();
    await call(novelUrl(other, other.chapters[0].id));
    assert.deepEqual(api.apiRequests().filter((r) => /recommendations|myworks/.test(r)), [`/api/novel/${other.id}/recommendations?count=12`]);
    assert.ok(await caches.default.match(new Request(`${SITE}/__seo-worker/chapter-similar-v1/${other.id}/`)));
  } finally { api.restore(); }
});

test("a failed read of either answer leaves the block out and the page short-lived; an empty answer is no failure", async () => {
  const { novels, reader, recommendations } = similarSite();
  const chapter = novelUrl(reader, reader.chapters[0].id);
  for (const [name, broken] of [["recommendations", /\/recommendations$/], ["the account's novels", /^\/api\/myworks\//]]) {
    for (const status of [500, 0]) {
      const api = fakeApi(novels, { recommendations: () => recommendations, fail: (path) => (broken.test(path) ? status : undefined) });
      try {
        const response = await call(chapter);
        const html = await response.text();
        assert.equal(response.status, 200, name);
        assert.equal(html.includes("روايات مشابهة"), false, name);
        assert.ok(html.includes("<h1>الفصل 1</h1>"), name);
        assert.equal(response.headers.get("Cache-Control"), "public, max-age=300", name);
        assert.equal(await caches.default.match(new Request(SIMILAR_KEY(reader))), undefined, `${name}: nothing kept`);
        // Asked again on the next render.
        api.clear();
        await call(novelUrl(reader, reader.chapters[1].id));
        assert.ok(api.apiRequests().some((r) => r.includes("/recommendations?count=12")), name);
      } finally { api.restore(); }
    }
  }
  // No recommendations: no block, and the page is whole (an hour), the empty answer kept.
  const empty = fakeApi(novels, { recommendations: () => [] });
  try {
    const response = await call(chapter);
    assert.equal((await response.text()).includes("روايات مشابهة"), false);
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600");
    assert.deepEqual((await (await caches.default.match(new Request(SIMILAR_KEY(reader)))).json()).recommendations, []);
  } finally { empty.restore(); }
});

test("guard: the same answers give the worker's chapter page and the app's reader the same novels in the same order", async () => {
  // The answers tests/visual/reader.spec.js gives the app's reader for this chapter (the visual harness's
  // recommendations and account's novels: one of the account's own among them, left out), here given to the worker.
  const answer = (path) => apiAnswer("GET", new URL(`https://api-sareed.runasp.net${path}`)).body;
  const recommendations = answer(recommendationsPath(NOVEL.id));
  const works = answer(authorWorksPath(NOVEL.author.id)).items;
  const novel = { ...NOVEL, chapters: [{ id: NOVEL_CHAPTER.id, title: NOVEL_CHAPTER.title, paragraphs: NOVEL_CHAPTER.paragraphs }] };
  const api = fakeApi([novel], { recommendations: () => recommendations, works: () => works });
  try {
    const html = await (await call(novelUrl(novel, NOVEL_CHAPTER.id))).text();
    const links = hrefs(sectionOf(html, "روايات مشابهة"));
    const app = chapterSimilarShelf({ recommendations, works, novel: NOVEL, chapterId: NOVEL_CHAPTER.id });
    assert.equal(links.length, CHAPTER_SIMILAR_LINKS);
    assert.deepEqual(links, app.map((n) => `/novel/${n.slug}`));
    // reader.spec.js checks the app's reader links these three, in this order.
    assert.deepEqual(app.map((n) => n.title), ["مدينة بلا ساعات", "بيت الأشباح في حارة الياسمين", "خيوط العنكبوت"]);
    assert.ok(works.some((work) => work.id !== NOVEL.id && recommendations.some((item) => item.id === work.id)), "one of the account's novels is recommended");
  } finally { api.restore(); }
});

test("chapterSimilarNovels: three in a row from where the chapter id points, all when there are no more", () => {
  const list = ["a", "b", "c", "d", "e", "f"];
  const picked = chapterSimilarNovels(list, "1A1A1A1A-0000-4000-8000-000000000001");
  assert.equal(picked.length, 3);
  const start = list.indexOf(picked[0]);
  assert.deepEqual(picked, [0, 1, 2].map((i) => list[(start + i) % 6]));
  // The id's case doesn't matter.
  assert.deepEqual(picked, chapterSimilarNovels(list, "1a1a1a1a-0000-4000-8000-000000000001"));
  assert.deepEqual(chapterSimilarNovels(["a", "b"], "x"), ["a", "b"]);
  assert.deepEqual(chapterSimilarNovels(null, "x"), []);
});

test("a novel page says when it was last updated: its newest chapter's day on the UTC calendar", async () => {
  const novel = {
    ...NOVELS.romance,
    chapters: [
      { id: "5e5e5e5e-0000-4000-8000-000000000001", title: "واحد", publishedAt: "2026-11-02T10:00:00Z", paragraphs: [text(0, "نص")] },
      // The newest: late on the 17th in UTC (the 18th in Riyadh). The list isn't in date order.
      { id: "5e5e5e5e-0000-4000-8000-000000000003", title: "ثلاثة", publishedAt: "2026-12-17T23:30:00Z", paragraphs: [text(0, "نص")] },
      { id: "5e5e5e5e-0000-4000-8000-000000000002", title: "اثنان", publishedAt: "2026-12-01T08:00:00Z", paragraphs: [text(0, "نص")] },
    ],
  };
  const api = fakeApi([novel, NOVELS.empty]);
  try {
    const html = await (await call(novelUrl(novel))).text();
    const line = '<p>آخر تحديث: <time datetime="2026-12-17T23:30:00.000Z">17 ديسمبر 2026</time></p>';
    assert.ok(html.includes(line), "the line");
    // Next to the status line.
    assert.ok(html.indexOf(line) > html.indexOf("<p>الحالة: مستمرة</p>"));
    assert.ok(html.indexOf(line) - html.indexOf("<p>الحالة: مستمرة</p>") < 40);
    // No chapters, no date.
    const empty = await (await call(novelUrl(NOVELS.empty))).text();
    assert.equal(empty.includes("آخر تحديث"), false);
  } finally { api.restore(); }
});

test("every crawler page's footer links Sard's accounts under «تابعنا»; /about has a line that links them", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const row = `<p>تابعنا: ${SOCIAL_ACCOUNTS.map((a) => `<a href="${a.url}" target="_blank" rel="me noopener">سرد على ${a.name}</a>`).join(" | ")}</p>`;
    assert.ok(row.includes("سرد على إنستغرام"));
    const { revolution } = NOVELS;
    for (const path of ["/", "/about", "/genre/fantasy", novelUrl(revolution), novelUrl(revolution, revolution.chapters[0].id), "/privacy", "/android"]) {
      const html = await (await call(path)).text();
      const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1] ?? "";
      assert.ok(footer.includes(row), path);
    }
    const about = await (await call("/about")).text();
    const link = (a) => `<a href="${a.url}" target="_blank" rel="me noopener">${a.name}</a>`;
    const [facebook, instagram, tiktok] = SOCIAL_ACCOUNTS;
    assert.ok(about.includes(`<p>تابع سرد على ${link(facebook)} و${link(instagram)} و${link(tiktok)}.</p>`));
  } finally { api.restore(); }
});

test("the wiki's h1 names the novel", async () => {
  const novel = { ...NOVELS.revolution, wiki: [{ id: "e1e1e1e1-0000-4000-8000-000000000001", name: "سالم", sectionName: "غلاف", shortDescription: "بطل الرواية." }] };
  const api = fakeApi([novel]);
  try {
    const html = await (await call(`/novel/${novel.id}/wikipedia`)).text();
    assert.equal(wikiHeading(novel.title), "موسوعة رواية ثورة في العالم المظلم");
    assert.deepEqual([...html.matchAll(/<h1>(.*?)<\/h1>/g)].map((m) => m[1]), ["موسوعة رواية ثورة في العالم المظلم"]);
  } finally { api.restore(); }
});
