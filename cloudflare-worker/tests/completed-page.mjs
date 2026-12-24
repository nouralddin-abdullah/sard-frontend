// /completed («روايات مكتملة»): the complete novels by genre, each once, for crawlers as the app shows them.
import test from "node:test";
import assert from "node:assert/strict";
import { META, NAME, completedSections } from "../../src/content/completed-page.js";
import { SITE, call, canonical, fakeApi, jsonLd, meta, title } from "./helpers/fake-api.mjs";

const ROMANCE = { slug: "romance", name: "Romance" };
const HORROR = { slug: "horror", name: "Horror" };
const novel = (n, extra) => ({
  id: `${n}`.repeat(8) + "-1111-4111-8111-111111111111", slug: `${n}aaaa-x`, title: `رواية ${n}`, status: "Completed",
  author: { userName: "w", displayName: "كاتب" }, genresList: [ROMANCE], chapters: [{ id: "c", title: "1", paragraphs: [] }], ...extra,
});
const NOVELS = [
  novel(1, { genresList: [HORROR, ROMANCE] }), novel(2), novel(3), novel(4, { status: "Ongoing" }), novel(5, { chapters: [] }),
];

test("the page lists each complete novel once under its first genre, with its own head and structured data", async () => {
  const api = fakeApi(NOVELS);
  try {
    const response = await call("/completed");
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    assert.equal(title(html), META.title);
    assert.equal(meta(html, "description"), META.description);
    assert.equal(canonical(html), `${SITE}/completed`);
    assert.match(html, new RegExp(`<h1>${NAME}</h1>`));
    assert.deepEqual([...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), ["روايات رومانسية مكتملة على سرد", "روايات رعب مكتملة على سرد"]);
    const main = html.match(/<main>([\s\S]*?)<\/main>/)[1];
    assert.deepEqual([...main.matchAll(/href="\/novel\/([^"]+)"/g)].map((m) => m[1]), ["2aaaa-x", "3aaaa-x", "1aaaa-x"]);
    const [collection, trail] = jsonLd(html);
    assert.equal(collection.mainEntity.numberOfItems, 3);
    assert.equal(trail["@type"], "BreadcrumbList");
    assert.ok(html.match(/<footer>([\s\S]*?)<\/footer>/)[1].includes(`<a href="/completed">${NAME}</a>`));
  } finally {
    api.restore();
  }
});

test("a trailing slash is one 301; without the list crawlers get the app; an empty list is noindex", async () => {
  let api = fakeApi(NOVELS);
  try {
    const response = await call("/completed/");
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("Location"), `${SITE}/completed`);
  } finally {
    api.restore();
  }
  api = fakeApi(NOVELS, { fail: (path) => (path === "/api/search/novels" ? 500 : undefined) });
  try {
    assert.equal(await (await call("/completed")).text(), "React app");
  } finally {
    api.restore();
  }
  api = fakeApi([]);
  try {
    assert.match(await (await call("/completed")).text(), /name="robots" content="noindex, follow"/);
  } finally {
    api.restore();
  }
});

test("an unknown genre, a repeated novel and a blank title are left out", () => {
  const item = { id: "a", slug: "a", title: "أ", genres: ["Romance"] };
  const sections = completedSections([item, item, { ...item, id: "b", genres: ["Poetry"] }, { ...item, id: "c", title: " " }]);
  assert.deepEqual(sections.map((s) => [s.slug, s.novels.length]), [["romance", 1]]);
  assert.deepEqual(completedSections(undefined), []);
});
