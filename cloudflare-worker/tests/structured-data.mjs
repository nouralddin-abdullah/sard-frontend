// P3-12 (docs/seo/audit-actions.md): Book names the site as its publisher (the home page's Organization, by @id) and
// says whether it is free to read; Chapter has dateModified where the API gives one; and every JSON-LD block on every
// page type has a schema.org shape (tests/helpers/schema-org.mjs: real types, real properties, well-formed values).
import test from "node:test";
import assert from "node:assert/strict";
import { organizationJsonLd } from "../../src/utils/seo.js";
import { NOVELS, SITE, call, fakeApi, jsonLd, novelUrl } from "./helpers/fake-api.mjs";
import { schemaProblems } from "./helpers/schema-org.mjs";

const block = (html, type) => jsonLd(html).find((b) => b["@type"] === type);

const WIKI_ENTRY = {
  id: "e1e1e1e1-0000-4000-8000-000000000001",
  novelId: NOVELS.revolution.id,
  name: "سالم",
  section: "الشخصيات",
  shortDescription: "بطل الرواية، يبحث عن أخيه المفقود في الممالك المتحاربة.",
  description: "شاب من المدينة القديمة. ".repeat(12),
  role: "البطل",
  createdAt: "2026-11-01T10:00:00",
  updatedAt: "2026-11-02T10:00:00",
};

const novels = () => [
  { ...NOVELS.revolution, coverImageUrl: "https://cdn.test/novel-covers/5a837e37-694b-4a99-bb94-332ca08973c8/0123456789abcdef0123456789abcdef/960.webp", totalAverageScore: 4.5, reviewCount: 2, createdAt: "2026-10-01T10:00:00", wiki: [WIKI_ENTRY] },
  { ...NOVELS.sameAuthor, chapters: NOVELS.sameAuthor.chapters.map((c) => ({ ...c, isLocked: true, lockMessage: "مقفل." })) },
  ...[NOVELS.fantasy, NOVELS.mystery, NOVELS.romance, NOVELS.empty],
];

test("Book: publisher is the site's Organization (same @id as the home page's), isAccessibleForFree when known", async () => {
  const api = fakeApi(novels());
  try {
    const free = block(await (await call(novelUrl(NOVELS.revolution))).text(), "Book");
    assert.deepEqual(free.publisher, { "@type": "Organization", "@id": `${SITE}/#organization`, name: "سرد", url: `${SITE}/` });
    assert.equal(free.publisher["@id"], organizationJsonLd()["@id"]);
    assert.equal(free.isAccessibleForFree, true);

    // A locked chapter (early access): not free.
    const locked = block(await (await call(novelUrl(NOVELS.sameAuthor))).text(), "Book");
    assert.equal(locked.isAccessibleForFree, false);
    assert.equal(locked.publisher["@id"], `${SITE}/#organization`);

    // No published chapter: nothing to read, so nothing said.
    const empty = block(await (await call(novelUrl(NOVELS.empty))).text(), "Book");
    assert.equal("isAccessibleForFree" in empty, false);
  } finally { api.restore(); }
});

test("Book: isAccessibleForFree is unsaid when the chapter list can't be read", async () => {
  const api = fakeApi(novels(), { fail: (path) => (path === `/api/novel/${NOVELS.revolution.id}/chapter` ? 500 : undefined) });
  try {
    const book = block(await (await call(novelUrl(NOVELS.revolution))).text(), "Book");
    assert.equal("isAccessibleForFree" in book, false);
  } finally { api.restore(); }
});

test("Chapter: dateModified from the API's updatedAt, never before the chapter came out; none when the API has none", async () => {
  const [first, second, third] = NOVELS.revolution.chapters;
  const novel = {
    ...NOVELS.revolution,
    chapters: [
      { ...first, publishedAt: "2026-11-01T08:00:00Z", updatedAt: "2026-11-05T09:30:00.1234567" },
      { ...second, publishedAt: "2026-11-02T08:00:00Z", updatedAt: "2026-11-01T00:00:00Z" },
      { ...third, publishedAt: "2026-11-03T08:00:00Z" },
    ],
  };
  const api = fakeApi([novel]);
  try {
    const edited = block(await (await call(novelUrl(novel, first.id))).text(), "Chapter");
    assert.equal(edited.datePublished, "2026-11-01T08:00:00.000Z");
    assert.equal(edited.dateModified, "2026-11-05T09:30:00.123Z");
    const odd = block(await (await call(novelUrl(novel, second.id))).text(), "Chapter");
    assert.equal(odd.dateModified, "2026-11-02T08:00:00.000Z");
    const plain = block(await (await call(novelUrl(novel, third.id))).text(), "Chapter");
    assert.equal(plain.datePublished, "2026-11-03T08:00:00.000Z");
    assert.equal("dateModified" in plain, false);
  } finally { api.restore(); }
});

test("every JSON-LD block on every page type has a schema.org shape: real types and properties, well-formed values", async () => {
  const api = fakeApi(novels());
  const { revolution } = NOVELS;
  const pages = [
    "/", "/about", "/android", "/privacy", "/terms", "/guidelines", "/delete-account",
    "/genre/fantasy", "/genre/fantasy?page=1", "/genre/romance",
    "/profile/Writer_A",
    novelUrl(revolution), novelUrl(NOVELS.sameAuthor), novelUrl(NOVELS.empty),
    ...revolution.chapters.map((c) => novelUrl(revolution, c.id)), novelUrl(NOVELS.sameAuthor, NOVELS.sameAuthor.chapters[0].id),
    `/novel/${revolution.id}/wikipedia`, `/novel/${revolution.id}/wikipedia/${WIKI_ENTRY.id}`,
  ];
  try {
    const types = new Set();
    for (const path of pages) {
      const response = await call(path);
      assert.equal(response.status, 200, path);
      const blocks = jsonLd(await response.text());
      if (path !== "/about") assert.ok(blocks.length, path);
      for (const data of blocks) {
        types.add(data["@type"]);
        assert.deepEqual(schemaProblems(data), [], `${path} ${data["@type"]}`);
      }
    }
    assert.deepEqual([...types].sort(), ["Article", "Book", "BreadcrumbList", "Chapter", "CollectionPage", "Organization", "ProfilePage", "WebSite"]);
  } finally { api.restore(); }
});

test("the checker itself catches invented properties, bad values and wrong nesting", () => {
  const ok = { "@context": "https://schema.org", "@type": "Book", name: "x", url: `${SITE}/novel/x`, inLanguage: "ar" };
  assert.deepEqual(schemaProblems(ok), []);
  assert.match(schemaProblems({ ...ok, chapterCount: 3 }).join(), /chapterCount: not a property of Book/);
  assert.match(schemaProblems({ ...ok, url: "/novel/x" }).join(), /not an absolute https URL/);
  assert.match(schemaProblems({ ...ok, dateModified: "2026-11-05T09:30:00" }).join(), /ISO 8601/);
  assert.match(schemaProblems({ ...ok, isAccessibleForFree: "true" }).join(), /not a boolean/);
  assert.match(schemaProblems({ ...ok, description: "" }).join(), /description: empty/);
  assert.match(schemaProblems({ ...ok, publisher: { "@type": "Organisation", name: "سرد" } }).join(), /Organisation is not/);
  assert.match(schemaProblems({ ...ok, isPartOf: { "@context": "https://schema.org", "@type": "Book", name: "y" } }).join(), /only the top object/);
  assert.match(schemaProblems({ ...ok, "@type": "Chapter", position: 0 }).join(), /not a position/);
});
