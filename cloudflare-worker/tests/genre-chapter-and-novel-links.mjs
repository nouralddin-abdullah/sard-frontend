// SEO S6: the blocks the app shows too, on crawler pages. Genre pages: the sentence naming the genre's most read
// novels (page 1), «أحدث روايات …», and «روايات … مكتملة على سرد» (page 1, one request). Chapter pages: three of the
// novel page's «روايات مشابهة», with no request of their own. Novel pages: «آخر تحديث» (the newest chapter, UTC day).
// Every page: the footer's «تابعنا» row; /about: the line that links the same accounts. The wiki's h1 names the novel.
import test from "node:test";
import assert from "node:assert/strict";
import { SOCIAL_ACCOUNTS } from "../../src/constants/social.js";
import { GENRE_PAGES } from "../../src/content/genre-pages.js";
import {
  CHAPTER_SIMILAR_LINKS,
  chapterSimilarNovels,
  genreCompleteHeading,
  genreMostRead,
  genrePageIntro,
  wikiHeading,
} from "../../src/utils/seo.js";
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
const COMPLETE_REQUEST = "/api/genre/fantasy/novels?PageNumber=1&PageSize=8&Sorting=popular&IsCompleted=true";

test("a genre's first page lists its complete novels, most read first, with covers, from one request", async () => {
  const novels = genreNovels(30, { title: (i) => (i === 3 ? "حكاية رقم 3 (مكتملة)" : `حكاية رقم ${i}`) });
  const api = fakeApi(novels);
  try {
    const html = await (await call("/genre/fantasy")).text();
    assert.equal(genreCompleteHeading("فانتازيا"), "روايات فانتازيا مكتملة على سرد");
    const section = sectionOf(html, "روايات فانتازيا مكتملة على سرد");
    assert.ok(section, "the section is there");
    // The first eight complete novels as the API orders them by reads: 0, 3, 6, ... 21.
    const complete = novels.filter((n) => n.status === "Completed").slice(0, 8);
    assert.deepEqual(hrefs(section), complete.map((n) => `/novel/${n.slug}`));
    // Covers from the site's own domain, and the displayed title (no «(مكتملة)» the author typed into it).
    assert.ok(section.includes(`<img src="${SITE}/cdn/covers/novel-covers/${novels[0].id}/0123456789abcdef0123456789abcdef/320.webp"`));
    assert.ok(section.includes('alt="غلاف رواية حكاية رقم 3"'));
    assert.ok(section.includes(">حكاية رقم 3</a>"));
    assert.deepEqual(api.apiRequests().filter((r) => r.includes("IsCompleted")), [COMPLETE_REQUEST]);

    // Warm (the catalog and covers cached): the page's requests are its list, the genres and the complete novels.
    api.clear();
    await call("/genre/fantasy?sorting=newest");
    assert.deepEqual(api.apiRequests(), [
      "/api/genre/fantasy/novels?PageNumber=1&PageSize=20&Sorting=popular",
      "/api/genre",
      COMPLETE_REQUEST,
    ]);

    // Page 2 has none, and doesn't ask.
    api.clear();
    const page2 = await (await call("/genre/fantasy?page=2")).text();
    assert.equal(page2.includes("مكتملة على سرد"), false);
    assert.equal(api.apiRequests().some((r) => r.includes("IsCompleted")), false);
  } finally { api.restore(); }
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
  assert.equal(genreMostRead("فانتازيا", [{ slug: "a", title: "أ", totalViews: 0 }]), null);
  assert.deepEqual(genreMostRead("فانتازيا", [{ slug: "a", title: "أ", totalViews: 3 }]).novels, [{ slug: "a", title: "أ" }]);
});

test("a chapter ends with three of its novel page's similar novels, picked by the chapter, with no request of its own", async () => {
  const novels = genreNovels(12, { complete: () => false });
  const reader = novels[0];
  reader.chapters = Array.from({ length: 8 }, (_, c) => ({
    id: `a100cccc-0000-4000-8000-00000000000${c}`, title: `الفصل ${c + 1}`, paragraphs: [text(0, "نص الفصل.")],
  }));
  const api = fakeApi(novels);
  try {
    const novelPage = await (await call(novelUrl(reader))).text();
    const similar = hrefs(sectionOf(novelPage, "روايات مشابهة"));
    assert.ok(similar.length > CHAPTER_SIMILAR_LINKS, `${similar.length} similar novels on the novel page`);

    const picked = new Set();
    for (const chapter of reader.chapters) {
      api.clear();
      const html = await (await call(novelUrl(reader, chapter.id))).text();
      const links = hrefs(sectionOf(html, "روايات مشابهة"));
      // The same rule the app's reader uses, over the novel page's list.
      assert.deepEqual(links, chapterSimilarNovels(similar, chapter.id));
      assert.equal(links.length, CHAPTER_SIMILAR_LINKS);
      assert.equal(links.includes(`/novel/${reader.slug}`), false);
      links.forEach((link) => picked.add(link));
      // After the chapter text and its navigation, inside <main>.
      assert.ok(html.indexOf("روايات مشابهة") > html.indexOf("فهرس الفصول"));
      assert.ok(html.indexOf("روايات مشابهة") < html.indexOf("</main>"));
      // Only the chapter page's own requests (the catalog is cached): the novel, the chapter and the chapter list.
      assert.deepEqual(api.apiRequests(), [
        `/api/novel/${reader.slug}`,
        `/api/novel/${reader.id}/chapter/${chapter.id}`,
        `/api/novel/${reader.id}/chapter`,
      ]);
    }
    // Different chapters link different novels of the list.
    assert.ok(picked.size > CHAPTER_SIMILAR_LINKS, `${picked.size} novels linked over 8 chapters`);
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
