// Unit tests for the wiki pages' rules (wiki.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attributeRows,
  cachedNovel,
  descriptionParagraphs,
  entryArticles,
  entryEditPath,
  entryName,
  entryPath,
  galleryImages,
  relationshipRows,
  responseNovel,
  sameId,
  sameSectionName,
  sectionChanges,
  sectionIconId,
  sectionName,
  sectionNames,
  shownSection,
  wikiBreadcrumbs,
  wikiPath,
} from "./wiki.js";

const NOVEL_ID = "3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84";
const ENTRY_ID = "1e2f3a4b-5c6d-4e7f-8a9b-0c1d2e3f4a51";
const novel = { id: NOVEL_ID, slug: "3f9a2-ظل-الأمير-الأخير", title: " ظل الأمير الأخير " };

test("addresses: the wiki, an entry and its editor, by the novel's id in lower case (as the worker writes them)", () => {
  assert.equal(wikiPath(NOVEL_ID), `/novel/${NOVEL_ID}/wikipedia`);
  assert.equal(wikiPath(NOVEL_ID.toUpperCase()), `/novel/${NOVEL_ID}/wikipedia`);
  assert.equal(entryPath(NOVEL_ID, ENTRY_ID), `/novel/${NOVEL_ID}/wikipedia/${ENTRY_ID}`);
  assert.equal(entryPath(NOVEL_ID.toUpperCase(), ENTRY_ID.toUpperCase()), `/novel/${NOVEL_ID}/wikipedia/${ENTRY_ID}`);
  assert.equal(entryEditPath(NOVEL_ID, ENTRY_ID), `/novel/${NOVEL_ID}/wikipedia/${ENTRY_ID}/edit`);
});

test("the novel from the API's answer: present (an object or null) or absent (an older API)", () => {
  assert.deepEqual(responseNovel({ sections: [], novel: { id: NOVEL_ID, slug: novel.slug, title: " ظل " } }), {
    present: true,
    novel: { id: NOVEL_ID, slug: novel.slug, title: "ظل" },
  });
  assert.deepEqual(responseNovel({ sections: [], novel: null }), { present: true, novel: null });
  assert.deepEqual(responseNovel({ sections: [] }), { present: false, novel: null });
  assert.deepEqual(responseNovel(undefined), { present: false, novel: null });
  // A malformed one (no slug) is no novel to link to, but the field is there.
  assert.deepEqual(responseNovel({ novel: { id: NOVEL_ID, title: "ظل" } }), { present: true, novel: null });
});

test("the novel from the cache: the novel page's ['novel', slug], or the public list; nothing else", () => {
  const entries = [
    [["novel", NOVEL_ID, "chapters"], [{ id: NOVEL_ID, title: "فصل" }]],
    [["novel", NOVEL_ID, "chapter", "c1"], { id: NOVEL_ID, title: "فصل", slug: "x" }],
    [["novel", "3f9a2-ظل"], { id: NOVEL_ID.toUpperCase(), slug: novel.slug, title: "ظل الأمير الأخير", summary: "…" }],
  ];
  assert.deepEqual(cachedNovel(entries, NOVEL_ID), { id: NOVEL_ID.toUpperCase(), slug: novel.slug, title: "ظل الأمير الأخير" });
  assert.equal(cachedNovel(entries.slice(0, 2), NOVEL_ID), null);
  const list = [[["novel-list", "all"], [{ id: "other", slug: "a", title: "أ" }, { id: NOVEL_ID, slug: novel.slug, title: "ظل" }]]];
  assert.deepEqual(cachedNovel(list, NOVEL_ID), { id: NOVEL_ID, slug: novel.slug, title: "ظل" });
  assert.equal(cachedNovel([], NOVEL_ID), null);
  assert.equal(cachedNovel(undefined, NOVEL_ID), null);
});

test("section names compare as a reader reads them: case, tashkeel, tatweel, hamza forms aside", () => {
  assert.equal(sameSectionName("أماكن", "اماكن"), true);
  assert.equal(sameSectionName("الشخصيّات", "الشخصيات"), true);
  assert.equal(sameSectionName("مدينة", "مدينه"), true);
  assert.equal(sameSectionName("Places", " places "), true);
  assert.equal(sameSectionName("أماكن", "أشياء"), false);
  assert.equal(sameSectionName("", ""), false);
});

test("ids compare case-insensitively; a missing one never matches", () => {
  assert.equal(sameId("AbC", "abc"), true);
  assert.equal(sameId("abc", "abd"), false);
  assert.equal(sameId(null, null), false);
  assert.equal(sameId(undefined, "x"), false);
});

test("the trail is the worker's: سرد › novel › موسوعة الرواية (› entry)", () => {
  assert.deepEqual(wikiBreadcrumbs({ novel, novelId: NOVEL_ID }), [
    { label: "سرد", href: "/" },
    { label: "ظل الأمير الأخير", href: "/novel/3f9a2-%D8%B8%D9%84-%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D8%B1-%D8%A7%D9%84%D8%A3%D8%AE%D9%8A%D8%B1" },
    { label: "موسوعة الرواية" },
  ]);
  assert.deepEqual(wikiBreadcrumbs({ novel, novelId: NOVEL_ID, entry: "سيف" }).slice(2), [
    { label: "موسوعة الرواية", href: `/novel/${NOVEL_ID}/wikipedia` },
    { label: "سيف" },
  ]);
  // Without the novel (it couldn't be loaded), its item is skipped, never a link without an address.
  assert.deepEqual(wikiBreadcrumbs({ novel: null, novelId: NOVEL_ID, entry: "سيف" }), [
    { label: "سرد", href: "/" },
    { label: "موسوعة الرواية", href: `/novel/${NOVEL_ID}/wikipedia` },
    { label: "سيف" },
  ]);
  assert.equal(wikiBreadcrumbs({ novel: { slug: "abcde-x", title: "  " }, novelId: NOVEL_ID }).length, 2);
});

test("sections: names in order without repeats; icons stored, or by the usual names, else none", () => {
  const sections = [{ id: "1", name: "شخصيات", icon: "users" }, "أماكن", { id: "2", name: "شخصيات" }, { id: "3", name: "" }, null];
  assert.deepEqual(sectionNames(sections), ["شخصيات", "أماكن"]);
  assert.deepEqual(sectionNames(undefined), []);
  assert.equal(sectionName({ name: "فصائل" }), "فصائل");
  assert.equal(sectionName("فصائل"), "فصائل");
  assert.equal(sectionName(null), null);
  assert.equal(sectionIconId({ name: "أي شيء", icon: "Swords" }), "swords");
  assert.equal(sectionIconId({ name: "الأماكن", icon: null }), "map-pin");
  assert.equal(sectionIconId("Characters"), "users");
  assert.equal(sectionIconId({ name: "تعويذات" }), null);
});

test("the section shown: the chosen one while it exists, else the first, else none", () => {
  assert.equal(shownSection(["أ", "ب"], "ب"), "ب");
  assert.equal(shownSection(["أ", "ب"], null), "أ");
  assert.equal(shownSection(["أ", "ب"], "محذوف"), "أ");
  assert.equal(shownSection([], "أ"), null);
});

test("a section's changes: the icon always; the name and delete only with its placeholder and while it is empty", () => {
  const placeholder = { id: "aaaa", name: "شخصيات" };
  const entries = [{ id: "bbbb" }, { id: "cccc" }];
  assert.deepEqual(sectionChanges(placeholder, entries, 2), { placeholder: true, empty: false, icon: true, rename: false, remove: false });
  assert.deepEqual(sectionChanges(placeholder, [], 0), { placeholder: true, empty: true, icon: true, rename: true, remove: true });
  // The section's id is one of its entries (no placeholder): a rename would hide that entry, a delete would delete it.
  assert.deepEqual(sectionChanges({ id: "BBBB", name: "شخصيات" }, entries, 2), { placeholder: false, empty: false, icon: true, rename: false, remove: false });
  // One entry is enough to tell (the re-check before a write asks for one).
  assert.deepEqual(sectionChanges(placeholder, [{ id: "bbbb" }], 7).rename, false);
  // Not known yet.
  assert.equal(sectionChanges(placeholder, undefined, 2), null);
  assert.equal(sectionChanges(placeholder, entries, Number.NaN), null);
  assert.equal(sectionChanges({ name: "بلا رقم" }, entries, 2), null);
});

test("the description's paragraphs split at blank lines, whatever the line endings", () => {
  assert.deepEqual(descriptionParagraphs("الأولى\r\n\r\nالثانية\n\n\nالثالثة\nسطر"), ["الأولى", "الثانية", "الثالثة\nسطر"]);
  assert.deepEqual(descriptionParagraphs("  \r\n\r\n  "), []);
  assert.deepEqual(descriptionParagraphs(null), []);
});

test("attributes: names with text, numbers and lists; objects read as values; empty rows left out", () => {
  assert.deepEqual(
    attributeRows({
      " العمر ": 25,
      الموطن: "قرية الحدّادين",
      القوى: ["النار", " ", "الجليد"],
      الأصل: { الأب: "سالم", الأم: ["ليلى"] },
      فارغ: "",
      "  ": "بلا اسم",
      منطقي: true,
    }),
    [
      { label: "العمر", values: ["25"], list: false },
      { label: "الموطن", values: ["قرية الحدّادين"], list: false },
      { label: "القوى", values: ["النار", "الجليد"], list: true },
      { label: "الأصل", values: ["سالم", "ليلى"], list: false },
    ]
  );
  assert.deepEqual(attributeRows(null), []);
  assert.deepEqual(attributeRows(["a"]), []);
});

test("the gallery keeps pictures with a web address, with their captions", () => {
  assert.deepEqual(
    galleryImages([
      { id: "1", imageUrl: "https://images.test/a.png", caption: " الخريطة " },
      { id: "2", imageUrl: "javascript:alert(1)" },
      { id: "3", imageUrl: "" },
      { imageUrl: "http://images.test/b.png", caption: null },
    ]),
    [
      { id: "1", src: "https://images.test/a.png", caption: "الخريطة" },
      { id: "image-3", src: "http://images.test/b.png", caption: "" },
    ]
  );
  assert.deepEqual(galleryImages(undefined), []);
});

test("relationships: the other entry and what it is to this one; links to entries gone are left out", () => {
  assert.deepEqual(
    relationshipRows([
      { id: "r1", targetEntityId: "e2", targetEntityName: " راين ", targetEntityImage: "https://images.test/r.png", label: "منافس", reverseLabel: "غريب" },
      { id: "r2", targetEntityId: "e3", targetEntityName: "", label: "أب", reverseLabel: "ابن" },
      { id: "r3", targetEntityId: null, targetEntityName: "بلا رقم" },
      { id: "r4", targetEntityId: "e4", targetEntityName: "_section_أماكن" },
      { id: "r5", targetEntityId: "e5", targetEntityName: "إيما", targetEntityImage: null, reverseLabel: null },
    ]),
    [
      { id: "r1", entityId: "e2", name: "راين", image: "https://images.test/r.png", label: "غريب" },
      { id: "r5", entityId: "e5", name: "إيما", image: null, label: "" },
    ]
  );
});

test("articles with a title or a text, in order; an entry's name or «مدخل بلا اسم»", () => {
  assert.deepEqual(
    entryArticles([
      { id: "a", title: " الختم ", content: "<p>نص</p>" },
      { id: "b", title: "", content: "" },
      { id: "c", title: "", content: "<p>بلا عنوان</p>" },
    ]),
    [
      { id: "a", title: "الختم", content: "<p>نص</p>" },
      { id: "c", title: "", content: "<p>بلا عنوان</p>" },
    ]
  );
  assert.equal(entryName({ name: " سيف " }), "سيف");
  assert.equal(entryName({ name: "." }), "مدخل بلا اسم");
  assert.equal(entryName({ name: "_section_شخصيات" }), "مدخل بلا اسم");
  assert.equal(entryName(null, "بلا اسم"), "بلا اسم");
});
