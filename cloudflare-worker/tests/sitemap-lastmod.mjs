// What the worker's own sitemap says (the backend's copy is a byte-for-byte port of it: change both). The fixed pages in
// their order; a chapter's lastmod is when it came out or, when the API says it was edited after that (updatedAt, sent
// for those chapters only), when it was edited. Nothing else moves with an edit: not the novel, its genres, its author
// or the home page, and not `since` in the novel list (when the novel came out).
import test from "node:test";
import assert from "node:assert/strict";
import { SITE, call, fakeApi } from "./helpers/fake-api.mjs";

const cid = (n) => `5e000000-0000-4000-8000-00000000000${n}`;
const novel = (edited = {}) => ({
  id: "5e111111-0000-4000-8000-000000000000", slug: "5e111-رواية", title: "رواية", status: "Ongoing", summary: "ملخص.",
  author: { userName: "writer_s", displayName: "كاتب" }, genresList: [{ slug: "fantasy", name: "Fantasy" }],
  chapters: [1, 2, 3].map((n) => ({
    id: cid(n), title: `الفصل ${n}`, publishedAt: `2026-11-0${n}T08:00:00Z`, paragraphs: [], ...(edited[n] ? { updatedAt: edited[n] } : {}),
  })),
});

/** The sitemap's <url> lines and the novel list the worker keeps, for one novel. */
const build = async (n) => {
  const api = fakeApi([n]);
  try {
    const response = await call("/sitemap.xml");
    assert.equal(response.headers.get("X-Sard-Sitemap"), "worker");
    const lines = (await response.text()).split("\n").filter((line) => line.startsWith("  <url>"));
    const kept = await caches.default.match(new Request(`${SITE}/__seo-worker/novel-catalog-v4.json`));
    return { lines, catalog: await kept.json() };
  } finally { api.restore(); }
};
const chapterLine = (n, lastmod) =>
  `  <url><loc>${SITE}/novel/${encodeURIComponent("5e111-رواية")}/chapter/${cid(n)}</loc><lastmod>${lastmod}</lastmod><priority>0.6</priority></url>`;

test("the fixed pages: home, about, the legal pages, /delete-account, /android, the writers' pages, then the genres", async () => {
  const { lines } = await build(novel());
  const fixed = lines.slice(0, lines.findIndex((line) => line.includes("/genre/")));
  assert.deepEqual(fixed.slice(1), [
    ["/about", "0.5"], ["/privacy", "0.3"], ["/terms", "0.3"], ["/guidelines", "0.3"], ["/delete-account", "0.3"],
    ["/android", "0.5"], ["/authorsbenefits", "0.5"], ["/earnings", "0.5"],
  ].map(([path, priority]) => `  <url><loc>${SITE}${path}</loc><priority>${priority}</priority></url>`));
  assert.ok(fixed[0].startsWith(`  <url><loc>${SITE}/</loc><lastmod>`));
});

test("without updatedAt a chapter's lastmod is when it came out, as today", async () => {
  const { lines } = await build(novel());
  for (const n of [1, 2, 3]) assert.ok(lines.includes(chapterLine(n, `2026-11-0${n}T08:00:00.000Z`)), String(n));
});

test("an edited chapter's lastmod is the edit, never earlier than when it came out, and only its line changes", async () => {
  const before = await build(novel());
  // The first edited weeks later; the third with an updatedAt from before it came out (a scheduled draft).
  const after = await build(novel({ 1: "2026-12-10T09:30:00Z", 3: "2026-10-30T00:00:00Z" }));
  assert.ok(after.lines.includes(chapterLine(1, "2026-12-10T09:30:00.000Z")));
  assert.ok(after.lines.includes(chapterLine(2, "2026-11-02T08:00:00.000Z")));
  assert.ok(after.lines.includes(chapterLine(3, "2026-11-03T08:00:00.000Z")));
  // The home page, the genre, the novel and the author's profile keep their lines.
  assert.equal(after.lines.length, before.lines.length);
  assert.deepEqual(after.lines.filter((line, i) => line !== before.lines[i]), [chapterLine(1, "2026-12-10T09:30:00.000Z")]);
});

test("the novel list's `since` (when the novel came out) is unchanged by an edit", async () => {
  const before = await build(novel());
  const after = await build(novel({ 1: "2026-12-10T09:30:00Z" }));
  assert.equal(before.catalog.novels[0].since, "2026-11-01T08:00:00.000Z");
  assert.deepEqual(after.catalog, before.catalog);
});
