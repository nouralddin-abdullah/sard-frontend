// P3-11 and the genre pages' newest novels (docs/seo/audit-actions.md): the home, landing and genre pages show each
// listed novel's cover as a real <img> (alt «غلاف رواية {title}», width and height); a genre page links the genre's
// newest novels that it doesn't list already; and the sitemap gives every novel page its cover as an image entry,
// staying a valid sitemap within its limits.
import test from "node:test";
import assert from "node:assert/strict";
import { genreNewestHeading } from "../../src/utils/seo.js";
import { NOVELS, SITE, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

const R2 = "https://pub-test.r2.dev";
const standard = (id, width) => `${R2}/novel-covers/${id}/0123456789abcdef0123456789abcdef/${width}.webp`;
const COVERS = {
  revolution: standard(NOVELS.revolution.id, 960),
  fantasy: `${R2}/covers/ممالك النار (1).jpg `, // a legacy key: Arabic, spaces, brackets, a trailing space
  mystery: standard(NOVELS.mystery.id, 320),
  romance: standard(NOVELS.romance.id, 300), // a small source: no 320 file was made
};
const withCovers = () => Object.values(NOVELS).map((n) => {
  const key = Object.keys(NOVELS).find((k) => NOVELS[k] === n);
  return COVERS[key] ? { ...n, coverImageUrl: COVERS[key] } : n;
});
const LEGACY_ENCODED = `${R2}/covers/${encodeURIComponent("ممالك النار (1).jpg ")}`;

/** The <img> tags of a page: [{ src, alt, width, height, loading }]. */
const images = (html) => [...html.matchAll(/<img ([^>]+)>/g)].map(([, attrs]) =>
  Object.fromEntries([...attrs.matchAll(/(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v.replace(/&amp;/g, "&").replace(/&quot;/g, '"')])));

test("home and landing lists show each novel's cover: thumbnail, Arabic alt, width and height, inside the novel's link", async () => {
  const api = fakeApi(withCovers());
  try {
    for (const path of ["/", "/about"]) {
      const html = await (await call(path)).text();
      const covers = images(html);
      const revolution = covers.find((img) => img.src.includes(NOVELS.revolution.id));
      assert.deepEqual(revolution, {
        src: standard(NOVELS.revolution.id, 320), alt: "غلاف رواية ثورة في العالم المظلم", width: "160", height: "240", loading: "lazy",
      }, path);
      // The cover and the title are one link to the novel.
      assert.ok(html.includes(`<a href="${novelUrl(NOVELS.revolution)}"><img src="${standard(NOVELS.revolution.id, 320)}"`), path);
      assert.ok(covers.some((img) => img.src === LEGACY_ENCODED), `${path}: legacy cover as stored, encoded`);
      assert.ok(covers.some((img) => img.src === standard(NOVELS.mystery.id, 320)), path);
      assert.ok(covers.some((img) => img.src === standard(NOVELS.romance.id, 300)), `${path}: no 320 file for a 300 px cover`);
      // A novel without a cover: no image, the link as before. The status the author put in a title stays out of the alt.
      assert.ok(html.includes(`<a href="${novelUrl(NOVELS.sameAuthor)}">مدينة الضباب (مكتملة)</a>`), path);
      for (const img of covers) assert.ok(img.alt.startsWith("غلاف رواية ") && !img.alt.includes("رواية رواية"), img.alt);
    }
  } finally { api.restore(); }
});

test("genre pages show covers in their list", async () => {
  const api = fakeApi(withCovers());
  try {
    const html = await (await call("/genre/fantasy")).text();
    const srcs = images(html).map((img) => img.src);
    assert.ok(srcs.includes(standard(NOVELS.revolution.id, 320)));
    assert.ok(srcs.includes(LEGACY_ENCODED));
  } finally { api.restore(); }
});

// A big genre: 25 horror novels, listed most-read first (the given order), 20 to a page.
const HORROR = { slug: "horror", name: "Horror" };
const bigGenre = () => Array.from({ length: 25 }, (_, i) => {
  const n = String(i).padStart(2, "0");
  const id = `ab${n}0000-0000-4000-8000-000000000000`;
  return {
    id, slug: `ab${n}0-رعب-${n}`, title: `رعب ${n}`, status: "Ongoing", summary: "قصة رعب.",
    author: { userName: `horror_${n}`, displayName: `كاتب ${n}` }, genresList: [HORROR], createdAt: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00`,
    coverImageUrl: standard(id, 640),
    // Created on day i (novel 24 is the newest); novel 05's first chapter came out last, which doesn't make it newer:
    // the newest are by creation date, as the app's search (sortBy=Newest) orders them.
    chapters: [{ id: `ab${n}cccc-0000-4000-8000-000000000001`, title: "فصل", publishedAt: `2026-11-${String(i === 5 ? 28 : i + 1).padStart(2, "0")}T00:00:00Z`, paragraphs: [{ orderIndex: 0, content: "نص" }] }],
  };
});

test("a genre page links the genre's six newest novels that it doesn't list already, with their covers", async () => {
  const horror = bigGenre();
  // A newer novel without chapters (noindex) never shows.
  const empty = { ...NOVELS.empty, id: "abff0000-0000-4000-8000-000000000000", slug: "abff0-بلا-فصول", genresList: [HORROR], createdAt: "2026-12-01T00:00:00" };
  const api = fakeApi([...horror, empty]);
  try {
    const html = await (await call("/genre/horror")).text();
    const section = html.match(/<h2>أحدث روايات رعب<\/h2>\s*<ul>([\s\S]*?)<\/ul>/)?.[1];
    assert.ok(section, "the section is there");
    assert.equal(genreNewestHeading("رعب"), "أحدث روايات رعب");
    const linked = [...section.matchAll(/href="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
    // Newest by when they were created: 24, 23, 22, 21, 20, 19. Page 1 lists 00-19, so 19 is left out.
    assert.deepEqual(linked, ["24", "23", "22", "21", "20"].map((n) => `/novel/ab${n}0-رعب-${n}`));
    assert.equal(linked.some((l) => l.includes("بلا-فصول")), false);
    const covers = images(section);
    assert.equal(covers.length, 5);
    assert.deepEqual(covers[0], { src: standard(horror[24].id, 320), alt: "غلاف رواية رعب 24", width: "160", height: "240", loading: "lazy" });

    // Page 2 lists 20-24 itself: only 19 is left to link.
    const page2 = await (await call("/genre/horror?page=2")).text();
    const second = page2.match(/<h2>أحدث روايات رعب<\/h2>\s*<ul>([\s\S]*?)<\/ul>/)?.[1] ?? "";
    assert.deepEqual([...second.matchAll(/href="([^"]+)"/g)].map((m) => decodeURIComponent(m[1])), ["/novel/ab190-رعب-19"]);

    // A small genre lists all its novels on its page: no section.
    const small = await (await call("/genre/mystery")).text();
    assert.equal(small.includes("أحدث روايات"), false);
  } finally { api.restore(); }
});

test("the sitemap has an image entry with the cover for every novel page, and stays a valid sitemap", async () => {
  const api = fakeApi(withCovers());
  try {
    const response = await call("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), "application/xml; charset=utf-8");
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'));
    assert.ok(xml.endsWith("\n</urlset>"));
    const entries = xml.split("\n").slice(2, -1);
    // Each line one <url>: loc, an optional lastmod, priority, then any image entries (the order sitemap.xsd allows).
    const URL_LINE = /^ {2}<url><loc>(https:\/\/www\.sardnovels\.com\/[^<&]*)<\/loc>(?:<lastmod>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z<\/lastmod>)?<priority>(?:0\.\d|1\.0)<\/priority>((?:<image:image><image:loc>https:\/\/[^<]+<\/image:loc><\/image:image>)*)<\/url>$/;
    const byLoc = new Map();
    for (const line of entries) {
      const m = line.match(URL_LINE);
      assert.ok(m, line);
      byLoc.set(m[1], [...m[2].matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((i) => i[1].replace(/&amp;/g, "&")));
    }
    assert.ok(byLoc.size <= 50000);
    assert.ok(Buffer.byteLength(xml) < 50 * 1024 * 1024);
    assert.deepEqual(byLoc.get(`${SITE}${novelUrl(NOVELS.revolution)}`), [COVERS.revolution]);
    assert.deepEqual(byLoc.get(`${SITE}${novelUrl(NOVELS.fantasy)}`), [LEGACY_ENCODED]);
    assert.deepEqual(byLoc.get(`${SITE}${novelUrl(NOVELS.sameAuthor)}`), []); // no cover
    // Images only on novel pages (the page that shows the cover), never on chapters or other pages.
    for (const [loc, list] of byLoc) {
      if (list.length) assert.match(loc, /^https:\/\/www\.sardnovels\.com\/novel\/[^/]+$/, loc);
    }
    // The cover in the sitemap is the one the novel page shows.
    const page = await (await call(novelUrl(NOVELS.fantasy))).text();
    assert.ok(images(page).some((img) => img.src === LEGACY_ENCODED));
  } finally { api.restore(); }
});

test("the API failing on the way: the sitemap still lists every page and is kept for five minutes only", async () => {
  // No novel list: every novel and chapter (no near-duplicate is known), the covers still from the genre lists.
  let api = fakeApi(withCovers(), { fail: (path) => (path === "/api/novel" ? 500 : undefined) });
  try {
    const response = await call("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.ok(xml.includes(`<loc>${SITE}${novelUrl(NOVELS.revolution)}</loc>`));
    assert.ok(xml.includes(`<image:loc>${COVERS.revolution}</image:loc>`));
    assert.equal(response.headers.get("X-Sard-Partial"), "1");
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  } finally { api.restore(); }
  // No genre lists: no covers, so no images; the pages are all there.
  api = fakeApi(withCovers(), { fail: (path) => (/^\/api\/genre\/[^/]+\/novels$/.test(path) ? 0 : undefined) });
  try {
    const response = await call("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.ok(xml.includes(`<loc>${SITE}${novelUrl(NOVELS.revolution)}</loc>`));
    assert.equal(xml.includes("<image:image>"), false);
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  } finally { api.restore(); }
});

test("novel and chapter pages don't read the covers (the genre lists): only the genre pages and the sitemap do", async () => {
  const api = fakeApi(withCovers());
  try {
    await call(novelUrl(NOVELS.revolution));
    await call(novelUrl(NOVELS.revolution, NOVELS.revolution.chapters[0].id));
    assert.equal(api.apiRequests().some((r) => /^\/api\/genre\/[^/]+\/novels/.test(r)), false);
    await call("/genre/fantasy");
    assert.ok(api.apiRequests().some((r) => r.startsWith("/api/genre/romance/novels?PageNumber=1&PageSize=100&Sorting=newest")));
  } finally { api.restore(); }
});
