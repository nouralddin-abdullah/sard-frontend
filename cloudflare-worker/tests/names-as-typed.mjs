// The owner's rule (docs/seo/indexing-decisions.md): a novel's name is shown exactly as its writer typed it, in Google
// and on the site: status notes, emoji, dots, brackets, spaces and all. Only our own words around it adapt («رواية»,
// «كاملة»). The names below are awkward on purpose; every place the worker writes a name must have them unchanged, only
// escaped. Titles are compared without their status, emoji or «رواية» in one place alone, to find a novel uploaded
// twice (near-duplicates.js), and nothing that renders may use that comparison.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as nearDuplicates from "../near-duplicates.js";
import { novelCoverAlt, novelDescription, novelDownloadFaq, novelTitle, profileDescription, wikiHeading } from "../../src/utils/seo.js";
import { call, fakeApi, jsonLd, meta, novelUrl, title } from "./helpers/fake-api.mjs";

const LONG = "حكاية طويلة جداً عن مدينة بعيدة وأناس كثيرين لا يعرفون بعضهم أبداً ولا يعرفهم أحد";
const NAMES = {
  emoji: "خطوة 💫",
  flag: "ملحمة سفينة الفكر وحرية فلسطين 🇵🇸",
  dots: "المنزل الغريب ...",
  leadingDots: ".. الياااا",
  status: "شيخ في محراب قلبي ( مكتملة )",
  editing: "لعنة الفراعنة  (قيد التعديل )",
  slash: "ديجور الهوى/ كاملة",
  brackets: "أحفاد اليخاندرو ( ابواب الجحيم التسعة)",
  quotes: 'مملكة سفيد " أول الآثمين"',
  novelWord: "رواية مذكرات الكاتب الهارب",
  novelWordBracket: "رواية( سراع على  المبادئ )",
  onlyStatus: "( مكتملة )",
  onlyEmoji: "💫",
  spaces: " Ship of Thought Pirate ☠️ ",
  html: `<قلب> & "نار" 'ماء' &amp; <3`,
  long: LONG,
};
const escaped = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

const COVER = "https://pub-test.r2.dev/novel-covers/ID/0123456789abcdef0123456789abcdef/960.webp";
const novels = Object.entries(NAMES).map(([key, name], i) => {
  const id = `${(0xa0 + i).toString(16)}000000-0000-4000-8000-000000000000`;
  return {
    id, slug: `${id.slice(0, 5)}-${key}`, title: name, status: "Ongoing", totalViews: 1000 - i, summary: "ملخص.",
    coverImageUrl: COVER.replace("ID", id), createdAt: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00`,
    // One account each, but the last two: their pages link each other as the account's other novels.
    author: { id: `author-${Math.min(i, 14)}`, userName: `writer_${Math.min(i, 14)}`, displayName: "كاتب" },
    genresList: [{ slug: "fantasy", name: "Fantasy" }],
    chapters: [{ id: `${id.slice(0, 8)}-0000-4000-8000-000000000001`, title: "الفصل الأول", paragraphs: [{ orderIndex: 0, content: "كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف ما ينتظره." }] }],
    wiki: [{ id: `${id.slice(0, 8)}-0000-4000-8000-0000000000ee`, novelId: id, name: "سالم", section: "شخصيات", shortDescription: "" }],
  };
});
const NOVEL_TWICE = /رواي[ةه]\s*رواي[ةه](?!\p{L})/u;
const COMPLETE = /(?<!\p{L})(?:مكتملة|كاملة)(?!\p{L})/gu;

test("a novel's page: the name as typed in the title tag, H1, trail, Book, link previews, cover alt and answer", async () => {
  const api = fakeApi(novels);
  try {
    for (const novel of novels) {
      const name = novel.title;
      const html = await (await call(novelUrl(novel))).text();
      const alt = name.startsWith("رواية") ? `غلاف ${name}` : `غلاف رواية ${name}`;
      assert.ok(title(html).includes(name), title(html));
      assert.equal(title(html), novelTitle(novel));
      assert.ok(html.includes(`<h1>${escaped(name)}</h1>`), name);
      assert.ok(html.includes(` › <span>${escaped(name)}</span></nav>`), name);
      assert.equal(meta(html, "og:title"), name);
      assert.equal(meta(html, "twitter:title"), name);
      assert.equal(meta(html, "og:image:alt"), alt);
      assert.ok(html.includes(`alt="${escaped(alt)}" width="320"`), name);
      const blocks = jsonLd(html);
      assert.equal(blocks.find((b) => b["@type"] === "Book").name, name);
      assert.equal(blocks.find((b) => b["@type"] === "BreadcrumbList").itemListElement.at(-1).name, name);
      // The short summary follows a sentence with the name: collapsed spaces, nothing else.
      assert.ok(meta(html, "description").includes(name.replace(/\s+/g, " ").trim()), meta(html, "description"));
      assert.ok(html.includes(`<h2>هل يمكن تحميل ${name.startsWith("رواية") ? "" : "رواية "}${escaped(name)} pdf؟</h2>`), name);
      assert.equal(NOVEL_TWICE.test(html), false, name);
      assert.ok((title(html).match(COMPLETE) ?? []).length <= 1, title(html));
    }
  } finally { api.restore(); }
});

test("a chapter's page and the wiki's name the novel as typed", async () => {
  const api = fakeApi(novels);
  try {
    for (const novel of novels) {
      const name = novel.title;
      const word = name.startsWith("رواية") ? "" : "رواية ";
      const chapter = await (await call(novelUrl(novel, novel.chapters[0].id))).text();
      assert.equal(title(chapter), `الفصل الأول - ${name} | سرد`);
      assert.ok(chapter.includes(`<p>من ${word}<a href="${novelUrl(novel)}">${escaped(name)}</a>`), name);
      assert.ok(chapter.includes(`<a href="${novelUrl(novel)}">${escaped(name)}</a> › <span>الفصل الأول</span>`), name);
      assert.equal(jsonLd(chapter).find((b) => b["@type"] === "Chapter").isPartOf.name, name);
      assert.ok(meta(chapter, "description").startsWith(`الفصل الأول من ${word}${name}: كان المطر`.replace(/\s+/g, " ")), meta(chapter, "description"));
      const wiki = await (await call(`/novel/${novel.id}/wikipedia`)).text();
      assert.equal(title(wiki), `موسوعة ${word}${name} | سرد`);
      assert.ok(wiki.includes(`<h1>موسوعة ${word}${escaped(name)}</h1>`), name);
      assert.ok(meta(wiki, "description").startsWith(`موسوعة ${word}${name} على سرد`.replace(/\s+/g, " ")), meta(wiki, "description"));
      const entry = await (await call(`/novel/${novel.id}/wikipedia/${novel.wiki[0].id}`)).text();
      assert.equal(title(entry), `سالم - موسوعة ${word}${name} | سرد`);
      for (const html of [chapter, wiki, entry]) assert.equal(NOVEL_TWICE.test(html), false, name);
    }
  } finally { api.restore(); }
});

test("every list names the novels as typed: home, genre, profile, the novel's and the chapter's links to others", async () => {
  const api = fakeApi(novels.map((novel) => ({ ...novel, status: "Completed" })));
  const link = (novel) => new RegExp(`<a href="${novelUrl(novel)}">(<img [^>]*>)?([^<]*)</a>`, "g");
  const seen = new Set();
  const check = (html, where) => {
    for (const novel of novels) {
      for (const [, img, text] of html.matchAll(link(novel))) {
        if (text === "فهرس الفصول") continue; // a chapter's link to its novel's list of chapters
        assert.equal(text, escaped(novel.title), where);
        if (img) assert.ok(img.includes(`alt="${escaped(novelCoverAlt(novel.title))}"`), `${where}: ${img}`);
        seen.add(`${where} ${novel.slug}`);
      }
    }
  };
  try {
    for (const path of ["/", "/about", "/genre/fantasy"]) {
      const html = await (await call(path)).text();
      check(html, path);
      for (const novel of novels) assert.ok(seen.has(`${path} ${novel.slug}`), `${path}: ${novel.title}`);
    }
    // The genre's most read novels, in its sentence.
    const genre = await (await call("/genre/fantasy")).text();
    assert.ok(genre.includes(`قراءة على سرد: «<a href="${novelUrl(novels[0])}">خطوة 💫</a>» و«`));
    const listed = jsonLd(genre).find((b) => b["@type"] === "CollectionPage").mainEntity.itemListElement.map((item) => item.name);
    assert.deepEqual(listed, novels.map((novel) => novel.title));

    // «روايات أخرى نشرها …» and «روايات مشابهة» on the novel pages, «روايات مشابهة» on the chapters'.
    for (const novel of novels) {
      check(await (await call(novelUrl(novel))).text(), "novel");
      check(await (await call(novelUrl(novel, novel.chapters[0].id))).text(), "chapter");
    }
    for (const novel of novels) assert.ok(seen.has(`novel ${novel.slug}`), `no novel page links ${novel.title}`);
    assert.ok([...seen].some((key) => key.startsWith("chapter ")));

    const profile = await (await call("/profile/writer_14")).text();
    check(profile, "profile");
    assert.ok(seen.has(`profile ${novels[14].slug}`) && seen.has(`profile ${novels[15].slug}`));
    assert.equal(meta(profile, "description"), `كاتب على سرد: ${NAMES.html}، ${LONG}`);
  } finally { api.restore(); }
});

test("a genre's newest and complete shelves name the novels as typed", async () => {
  // Twenty plain novels fill the first page, so the awkward ones are only in the shelves under it.
  const plain = Array.from({ length: 20 }, (_, i) => ({
    ...novels[0], id: `${(0x10 + i).toString(16)}000000-0000-4000-8000-00000000000a`, slug: `${(0x10 + i).toString(16)}000-p`, title: `رقم ${i}`, createdAt: "2025-01-01T00:00:00",
    chapters: [{ ...novels[0].chapters[0], id: `${(0x10 + i).toString(16)}000000-0000-4000-8000-00000000000b` }],
  }));
  const awkward = Object.values(NAMES).map((_, i) => ({ ...novels[i], status: "Completed" }));
  for (const eight of [awkward.slice(0, 8), awkward.slice(8)]) {
    const api = fakeApi([...plain, ...eight]);
    try {
      const html = await (await call("/genre/fantasy")).text();
      const shelf = (heading) => html.match(new RegExp(`<h2>${heading}</h2>\\s*<ul>([\\s\\S]*?)</ul>`))[1];
      const names = (part) => [...part.matchAll(/alt="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([, alt, text]) => [alt, text]);
      const expected = (list) => list.map((novel) => [escaped(novelCoverAlt(novel.title)), escaped(novel.title)]);
      assert.deepEqual(names(shelf("روايات فانتازيا مكتملة على سرد")), expected(eight));
      assert.deepEqual(names(shelf("أحدث روايات فانتازيا")), expected(eight.slice(-6).reverse()));
    } finally { api.restore(); }
  }
});

test("our own words adapt to the name: no second «رواية», no second «كاملة», «كاملة» still said where the name isn't", () => {
  for (const name of ["رواية حب", "روايه حب", "رواية: حب", "رواية(حب)", "«رواية» حب", "💫 رواية حب", "رِوَايَة حب", "رواية"]) {
    assert.equal(novelCoverAlt(name), `غلاف ${name}`);
    assert.equal(wikiHeading(name), `موسوعة ${name}`);
    assert.equal(novelTitle({ title: name }), `${name} - قراءة وتحميل | سرد`);
  }
  for (const name of ["روايات الرعب", "روايتي", "حب ورواية"]) assert.equal(novelCoverAlt(name), `غلاف رواية ${name}`);

  const summary = "حكاية شيخ شاب يعود إلى قريته بعد غياب طويل، فيجد كل شيء قد تغيّر إلا وعداً قديماً لم يفِ به أحد.";
  for (const name of ["قصة (مكتملة)", "قصة ( كاملة )", "قصة/كاملة", "قصة / مكتملة", "قصة [مكتمله]", "قصة - كاملة", "حياة كاملة", "كاملة 💫"]) {
    const novel = { title: name, status: "Completed", summary: "حب." };
    assert.equal(novelTitle(novel), `رواية ${name} - قراءة وتحميل | سرد`);
    assert.equal(novelDescription(novel), `اقرأ رواية ${name} على سرد، أو حمّلها في التطبيق لتقرأها بدون إنترنت. حب.`);
    // Complete: no «new chapters» to follow, though our «كاملة» is left out.
    assert.ok(novelDownloadFaq(novel).answer.includes(`يمكنك قراءة رواية ${name} على موقع سرد`), name);
    // After a real summary the sentence doesn't name the novel: «كاملة» is said once, there.
    assert.ok(novelDescription({ ...novel, summary }).endsWith("اقرأها كاملة على سرد أو حمّلها في التطبيق."), name);
  }
  assert.equal(novelTitle({ title: "الحقيقة الكاملة", status: "Completed" }), "رواية الحقيقة الكاملة كاملة - قراءة وتحميل | سرد");
  // An author's novels in their profile's description, cut only at its length.
  assert.equal(profileDescription({ name: "كاتب", novelTitles: ["خطوة 💫", "رواية <حب>"] }), "كاتب على سرد: خطوة 💫، رواية <حب>");
  const cut = profileDescription({ name: "كاتب", novelTitles: [LONG, LONG, LONG] });
  assert.ok(cut.length <= 160 && cut.endsWith("…"), cut);
});

test("guard: the comparison of two titles is private to near-duplicates.js; nothing that renders names it or can import it", () => {
  // What two titles share is a function of its own there, not exported.
  const root = new URL("../../", import.meta.url);
  const source = (path) => readFileSync(new URL(path, root), "utf8");
  assert.match(source("cloudflare-worker/near-duplicates.js"), /^const titleForMatchingOnly = /m);
  assert.deepEqual(Object.keys(nearDuplicates).sort(), [
    "NEAR_EMPTY_CHAPTERS", "chapterListsNeeded", "chapterTitleKey", "duplicateDecisions", "novelTitleKey", "titleGroups",
  ]);
  // Every source file of the app and the worker: none names it, the key made with it or the old display function, and
  // only the worker imports from near-duplicates.js, the grouping and its decisions alone.
  const files = [
    ...readdirSync(new URL("src/", root), { recursive: true }).map((path) => `src/${path.replaceAll("\\", "/")}`),
    ...readdirSync(new URL("cloudflare-worker/", root)).map((path) => `cloudflare-worker/${path}`),
  ].filter((path) => /\.(?:jsx?|mjs)$/.test(path) && !/\.test\.js$/.test(path) && path !== "cloudflare-worker/near-duplicates.js");
  assert.ok(files.length > 300 && files.includes("src/utils/seo.js") && files.includes("cloudflare-worker/seo-worker.js"), String(files.length));
  const importers = [];
  for (const path of files) {
    const text = source(path);
    assert.equal(/titleForMatchingOnly|novelTitleKey|displayNovelTitle/.test(text), false, path);
    const names = text.match(/import\s*([^;]*?)\s*from\s*["'][^"']*near-duplicates(?:\.js)?["']/)?.[1];
    if (names !== undefined || /import\(\s*["'][^"']*near-duplicates/.test(text)) importers.push([path, names]);
  }
  assert.deepEqual(importers, [
    ["cloudflare-worker/seo-worker.js", "{ NEAR_EMPTY_CHAPTERS, chapterListsNeeded, duplicateDecisions, titleGroups }"],
  ]);
});
