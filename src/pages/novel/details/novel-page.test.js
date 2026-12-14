// Unit tests for the novel page's rules (novel-page.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { novelDownloadFaq } from "../../../utils/seo.js";
import {
  authorShelf,
  chapterRows,
  findRenamedSlug,
  hasChapters,
  isFreeNovel,
  mayBeRenamed,
  novelBreadcrumbs,
  novelCanonical,
  novelStatus,
  readTarget,
  renamedTarget,
  similarShelf,
  splitAnswer,
} from "./novel-page.js";

const chapters = [
  { id: "AAAA0000-0000-4000-8000-000000000001", title: "البداية" },
  { id: "aaaa0000-0000-4000-8000-000000000002", title: "الطريق" },
  { id: "aaaa0000-0000-4000-8000-000000000003", title: "النهاية", isLocked: true },
];
const progressAt = (id) => ({ hasProgress: true, progress: { lastReadChapterId: id, lastReadChapterNumber: 2 } });

test("the canonical is the API's slug, encoded, as the worker writes it", () => {
  assert.equal(
    novelCanonical("3f9a2-ظل-الأمير-الأخير"),
    "https://www.sardnovels.com/novel/3f9a2-%D8%B8%D9%84-%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D8%B1-%D8%A7%D9%84%D8%A3%D8%AE%D9%8A%D8%B1"
  );
  assert.equal(novelCanonical("abcde-a (b)"), "https://www.sardnovels.com/novel/abcde-a%20(b)");
});

test("an old slug leads to the one novel with the same five-hex prefix, case-insensitive", () => {
  const novels = [
    { id: "1", slug: "3f9a2-الاسم-الجديد" },
    { id: "2", slug: "b2222-أخرى" },
  ];
  assert.equal(findRenamedSlug(novels, "3F9A2-الاسم-القديم"), "3f9a2-الاسم-الجديد");
  assert.equal(findRenamedSlug(novels, "  3f9a2-x "), "3f9a2-الاسم-الجديد");
});

test("no look-up result: no prefix, none or several matches, or the slug that was asked for", () => {
  const novels = [
    { id: "1", slug: "3f9a2-واحدة" },
    { id: "2", slug: "c3333-ثانية" },
    { id: "3", slug: "C3333-ثالثة" },
  ];
  assert.equal(findRenamedSlug(novels, "ظل-الأمير"), null);
  assert.equal(findRenamedSlug(novels, "3f9a-short"), null);
  assert.equal(findRenamedSlug(novels, "zzzzz-not-hex"), null);
  assert.equal(findRenamedSlug(novels, "d4444-unknown"), null);
  assert.equal(findRenamedSlug(novels, "c3333-two-match"), null);
  assert.equal(findRenamedSlug(novels, "3f9a2-واحدة"), null);
  assert.equal(findRenamedSlug(null, "3f9a2-x"), null);
  assert.equal(findRenamedSlug([{ id: "4" }], "3f9a2-x"), null);
  assert.equal(mayBeRenamed("3f9a2-x"), true);
  assert.equal(mayBeRenamed("create"), false);
});

test("the redirect keeps the chapter (lower-case) and the query", () => {
  assert.equal(renamedTarget("3f9a2-جديد"), "/novel/3f9a2-%D8%AC%D8%AF%D9%8A%D8%AF");
  assert.equal(
    renamedTarget("3f9a2-جديد", { chapterId: "AAAA0000-0000-4000-8000-000000000001", search: "?p=12" }),
    "/novel/3f9a2-%D8%AC%D8%AF%D9%8A%D8%AF/chapter/aaaa0000-0000-4000-8000-000000000001?p=12"
  );
  assert.equal(renamedTarget("3f9a2-جديد", { subpage: "supporters", search: "?x=1" }), "/novel/3f9a2-%D8%AC%D8%AF%D9%8A%D8%AF/supporters?x=1");
});

test("«ابدأ القراءة» opens the first chapter; «أكمل القراءة» the one she stopped at, while it is still listed", () => {
  assert.equal(readTarget([], null), null);
  assert.deepEqual(readTarget(chapters, null), { chapter: chapters[0], continuing: false });
  assert.deepEqual(readTarget(chapters, { hasProgress: false, progress: null }), { chapter: chapters[0], continuing: false });
  assert.deepEqual(readTarget(chapters, progressAt(chapters[1].id.toUpperCase())), { chapter: chapters[1], continuing: true });
  assert.deepEqual(readTarget(chapters, progressAt("deleted")), { chapter: chapters[0], continuing: false });
});

test("chapter rows: where she stopped, what she read, early access unless subscribed, and the newest-first order", () => {
  const rows = chapterRows(chapters, { progress: progressAt(chapters[1].id) });
  assert.deepEqual(
    rows.map(({ position, current, read, locked }) => ({ position, current, read, locked })),
    [
      { position: 1, current: false, read: true, locked: false },
      { position: 2, current: true, read: false, locked: false },
      { position: 3, current: false, read: false, locked: true },
    ]
  );
  assert.equal(chapterRows(chapters, { subscribed: true })[2].locked, false);
  assert.deepEqual(
    chapterRows(chapters, { newestFirst: true }).map((row) => row.position),
    [3, 2, 1]
  );
  assert.equal(chapterRows(chapters).some((row) => row.current || row.read), false);
});

test("free only with chapters and none locked; published chapters from the list once it is loaded", () => {
  assert.equal(isFreeNovel(chapters), false);
  assert.equal(isFreeNovel(chapters.slice(0, 2)), true);
  assert.equal(isFreeNovel([]), false);
  assert.equal(hasChapters({ chapterCount: 3 }, [], true), false);
  assert.equal(hasChapters({ chapterCount: 3 }, undefined, false), true);
  assert.equal(hasChapters({ chapterCount: 0 }, undefined, false), false);
});

test("status: complete by its status or its title, else ongoing or on hiatus", () => {
  assert.equal(novelStatus({ status: "Completed", title: "س" }), "complete");
  assert.equal(novelStatus({ status: "Ongoing", title: "مدينة الضباب (مكتملة)" }), "complete");
  assert.equal(novelStatus({ status: "Hiatus", title: "س" }), "hiatus");
  assert.equal(novelStatus({ status: "Ongoing", title: "س" }), "ongoing");
});

test("breadcrumbs: سرد › روايات {first genre} › title", () => {
  assert.deepEqual(
    novelBreadcrumbs({ title: "ظل", genresList: [{ name: "Fantasy", slug: "fantasy" }, { name: "Adventure", slug: "adventure" }] }),
    [{ label: "سرد", href: "/" }, { label: "روايات فانتازيا", href: "/genre/fantasy" }, { label: "ظل" }]
  );
  assert.deepEqual(novelBreadcrumbs({ title: "ظل", genresList: [] }), [{ label: "سرد", href: "/" }, { label: "ظل" }]);
});

test("the shelves: the account's other readable novels, then recommendations not already shown", () => {
  const novel = { id: "N", title: "هذه" };
  const works = [
    { id: "n", slug: "x", title: "هذه", chapterCount: 3 },
    { id: "A", slug: "a", title: "أولى", chapterCount: 2 },
    { id: "B", slug: "b", title: "  ", chapterCount: 2 },
    { id: "C", slug: "c", title: "بلا فصول", chapterCount: 0 },
    { id: "D", slug: "d", title: "مسودة", chapterCount: 1, isDraft: true },
    ...Array.from({ length: 14 }, (_, i) => ({ id: `W${i}`, slug: `w${i}`, title: `عمل ${i}`, chapterCount: 1 })),
  ];
  const shelf = authorShelf(works, novel);
  assert.equal(shelf.length, 12);
  assert.deepEqual(shelf.slice(0, 2).map((w) => w.id), ["A", "W0"]);
  const recommendations = [
    { id: "a", slug: "a", title: "أولى", chapterCount: 2 },
    { id: "N", slug: "n", title: "هذه", chapterCount: 3 },
    { id: "R1", slug: "r1", title: "مشابهة", chapterCount: 4 },
    { id: "R2", slug: "r2", title: "بلا فصول", chapterCount: 0 },
    ...Array.from({ length: 8 }, (_, i) => ({ id: `S${i}`, slug: `s${i}`, title: `رواية ${i}`, chapterCount: 1 })),
  ];
  const similar = similarShelf(recommendations, novel, shelf);
  assert.equal(similar.length, 6);
  assert.deepEqual(similar.slice(0, 2).map((r) => r.id), ["R1", "S0"]);
});

test("the download answer splits around its link to /android", () => {
  const faq = novelDownloadFaq({ title: "ظل الأمير", status: "Ongoing" }, { free: true });
  const [before, link, after] = splitAnswer(faq);
  assert.equal(link, "تطبيق سرد لأندرويد");
  assert.equal(`${before}${link}${after}`, faq.answer);
  assert.deepEqual(splitAnswer({ answer: "نص", appLinkText: "غير موجود" }), ["نص", null, ""]);
});
