// P3-4 (docs/seo/audit-actions.md): novels uploaded more than once under titles that read the same once normalized.
// The one with the most published chapters (then the oldest) stays indexable. A copy whose chapters are the kept
// novel's (same account, chapter titles matched) gets `noindex, follow` and a canonical to the kept novel (its chapters
// to the kept chapters); a near-empty copy only `noindex, follow`; another work that shares a title, nothing. Decided
// from the cached novel list, so a page costs no extra API call. The real pairs: docs/seo/indexing-decisions.md.
import test from "node:test";
import assert from "node:assert/strict";
import {
  NEAR_EMPTY_CHAPTERS,
  chapterListsNeeded,
  chapterTitleKey,
  duplicateDecisions,
  novelTitleKey,
  titleGroups,
} from "../near-duplicates.js";
import { matchKey } from "../../src/utils/arabic-text.js";
import { SITE, call, canonical, fakeApi, meta, novelUrl } from "./helpers/fake-api.mjs";

const text = (content) => [{ orderIndex: 0, content, contentType: "text" }];
const story = "كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف ما ينتظره.";
const novel = (id, slug, title, author, chapters, createdAt, extra = {}) => ({
  id, slug, title, status: "Ongoing", summary: "ملخص مكرر للرواية في نسختيها.", createdAt,
  author: { userName: author, displayName: author }, genresList: [{ slug: "mystery", name: "Mystery" }],
  chapters: chapters.map(([cid, ctitle]) => ({ id: cid, title: ctitle, paragraphs: text(story) })),
  ...extra,
});
const cid = (n) => `c0c0c0c0-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Same work uploaded twice by one account: the copy's chapters are the first two of the kept one (headings renamed).
const SAGA_KEPT = novel("aaaa1000-0000-4000-8000-000000000000", "aaaa1-ملحمة-البحر-وحقيقة-الأرض", "ملحمة البحر وحقيقة الأرض", "Sailor",
  [[cid(1), "افتتاحية الجزء الرابع و الفصل الأول: ما وراء الأفق"], [cid(2), "الفصل الثاني: بحر الأسماء"], [cid(3), "الفصل الثالث: الجزيرة"]], "2026-08-02T21:28:37.898639");
const SAGA_COPY = novel("aaaa2000-0000-4000-8000-000000000000", "aaaa2-ملحمة-البحر-و-حقيقة-الأرض-🌊", "ملحمة البحر و حقيقة الأرض 🌊", "sailor",
  [[cid(4), "الجزء الرابع الفصل الأول: ما وراء الأفق"], [cid(5), "الجزء الرابع    الفصل الثاني: بحر الأسماء"]], "2026-07-24T17:14:02.767417");
// The same title twice by one account, different chapters: the copy with one chapter is near-empty.
const WORLD_KEPT = novel("bbbb1000-0000-4000-8000-000000000000", "bbbb1-في-عالم-ٱخر-", "في عالم ٱخر ", "Rose",
  [[cid(6), "«في عالمٍ آخر»"], [cid(7), "الباب الذي لم يكن موجوداً"]], "2026-09-17T18:44:47.3539438");
const WORLD_COPY = novel("bbbb2000-0000-4000-8000-000000000000", "bbbb2-في-عالم-ٱخر", "في عالم ٱخر", "Rose",
  [[cid(8), "نبدٱ من جديد"]], "2026-09-17T18:19:19.4887008");
// Another account's novel that happens to share a title, with chapters of its own: another work.
const TITLE_KEPT = novel("cccc1000-0000-4000-8000-000000000000", "cccc1-الرسالة-الأخيرة", "الرسالة الأخيرة", "first",
  [[cid(9), "البداية"], [cid(10), "الطريق"], [cid(11), "النهاية"]], "2026-09-14T15:09:12");
const TITLE_OTHER = novel("cccc2000-0000-4000-8000-000000000000", "cccc2-الرسالة-الاخيرة", "الرسالة الاخيرة (مكتملة)", "second",
  [[cid(12), "مقدمة"], [cid(13), "رحلة"]], "2026-09-14T15:24:24");
// An empty copy: noindex already (no chapter), nothing more to decide.
const EMPTY_COPY = novel("dddd2000-0000-4000-8000-000000000000", "dddd2-ملحمة-البحر-وحقيقة-الأرض", "رواية ملحمة البحر وحقيقة الأرض", "Sailor", [], "2026-06-01T00:00:00");

const ALL = [SAGA_KEPT, SAGA_COPY, WORLD_KEPT, WORLD_COPY, TITLE_KEPT, TITLE_OTHER, EMPTY_COPY];
const catalogEntry = (n) => ({ id: n.id, title: n.title, author: n.author.userName, chapters: n.chapters.length, created: n.createdAt });

test("title keys: letters only; chapter keys: the words after the last colon", () => {
  assert.equal(novelTitleKey("في عالم ٱخر "), novelTitleKey("في عالم آخر"));
  assert.equal(novelTitleKey("ملحمة البحر و حقيقة الأرض 🌊"), novelTitleKey("ملحمة البحر وحقيقة الأرض"));
  assert.equal(novelTitleKey("الرسالة الاخيرة (مكتملة)"), novelTitleKey("الرسالة الأخيرة"));
  assert.equal(novelTitleKey("رواية ملحمة البحر وحقيقة الأرض"), novelTitleKey("ملحمة البحر وحقيقة الأرض"));
  assert.notEqual(novelTitleKey("ملحمة البحر وحرية الأرض"), novelTitleKey("ملحمة البحر وحقيقة الأرض"));
  assert.equal(novelTitleKey("💫"), "");
  assert.equal(chapterTitleKey("الجزء الرابع الفصل الأول: ما وراء الأفق"), chapterTitleKey("افتتاحية الجزء الرابع و الفصل الأول: ما وراء الأفق"));
  assert.equal(chapterTitleKey("الفصل الأول"), "الفصلالاول");
  assert.equal(chapterTitleKey("الفصل 2: ب"), "الفصل2ب"); // too little after the colon: the whole title
  assert.equal(chapterTitleKey("."), "");
});

test("title keys read a title without the status authors write into it, emoji or a leading «رواية», never anything else", () => {
  const cases = [
    ["شيخ في محراب قلبي ( مكتملة )", "شيخ في محراب قلبي"],
    ["ديجور الهوى/ كاملة", "ديجور الهوى"],
    ["لعنة الفراعنة  (قيد التعديل )", "لعنة الفراعنة"],
    ["روح ملاكي ( جاري تعديل السرد )", "روح ملاكي"],
    ["ما بين الألف وكوز الذرة (مكتملة )", "ما بين الألف وكوز الذرة"],
    ["قصة - مكتمله", "قصة"],
    ["قصة | قيد الكتابة - مكتملة", "قصة"],
    ["قصة [قيد-التعديل]", "قصة"],
    ["أحفاد اليخاندرو ( ابواب الجحيم التسعة)", "أحفاد اليخاندرو (ابواب الجحيم التسعة)"],
    ["فراعنة الالفينات (لعنة الفراعنة ٣)", "فراعنة الالفينات (لعنة الفراعنة ٣)"],
    ["عشقتك مجنونتي (بنت الشيطان 2)", "عشقتك مجنونتي (بنت الشيطان 2)"],
    ['مملكة سفيد " أول الآثمين"', 'مملكة سفيد "أول الآثمين"'],
    ['أسد مشكى "ما بعد الجلاء "', 'أسد مشكى "ما بعد الجلاء"'],
    ["رواية مذكرات الكاتب الهارب", "مذكرات الكاتب الهارب"],
    ["رواية( سراع على  المبادئ )", "سراع على المبادئ"],
    ["رواية ( ثمن المبادئ )", "ثمن المبادئ"],
    ["روايات الرعب", "روايات الرعب"], // not a leading «رواية»
    ["حياة كاملة", "حياة كاملة"], // «كاملة» that is part of the title (no bracket, no separator)
    ["الحقيقة الكاملة", "الحقيقة الكاملة"],
    ["خطوة 💫", "خطوة"],
    ["ملحمة سفينة الفكر وحرية فلسطين 🇵🇸", "ملحمة سفينة الفكر وحرية فلسطين"],
    [" Ship of Thought Pirate ☠️ ", "Ship of Thought Pirate"],
    [".. الياااا", "الياااا"],
    ["المنزل الغريب ...", "المنزل الغريب"],
    ["دارك:حكاية كيانين", "دارك:حكاية كيانين"],
    ["لا توجد إشارة | NO SIGNAL", "لا توجد إشارة | NO SIGNAL"],
    ["قلبي اختار الخطأ؟", "قلبي اختار الخطأ؟"],
    ["الحقيقه (غموض)", "الحقيقه (غموض)"],
    ["( مكتملة )", "(مكتملة)"], // nothing would be left: the stored title, tidied
    ["💫", "💫"],
  ];
  for (const [stored, compared] of cases) assert.equal(novelTitleKey(stored), matchKey(compared), stored);
});

test("groups keep the copy with the most published chapters, then the oldest; decisions follow the rules", () => {
  const groups = titleGroups(ALL.map(catalogEntry));
  assert.deepEqual(groups.map((g) => g.map((n) => n.id)), [
    [SAGA_KEPT.id, SAGA_COPY.id, EMPTY_COPY.id],
    [WORLD_KEPT.id, WORLD_COPY.id],
    [TITLE_KEPT.id, TITLE_OTHER.id],
  ]);
  // Ties go to the older novel.
  const tie = titleGroups([{ ...catalogEntry(WORLD_COPY), chapters: 2 }, catalogEntry(WORLD_KEPT)]);
  assert.equal(tie[0][0].id, WORLD_COPY.id);

  // Chapter lists only for same-account copies with chapters (and their kept novel).
  assert.deepEqual(chapterListsNeeded(groups).sort(), [SAGA_KEPT.id, SAGA_COPY.id, WORLD_KEPT.id, WORLD_COPY.id].sort());
  const lists = new Map(ALL.map((n) => [n.id, n.chapters.map((c) => ({ id: c.id, title: c.title }))]));
  assert.deepEqual(duplicateDecisions(groups, lists), {
    [SAGA_COPY.id]: { keep: SAGA_KEPT.id, same: true, chapters: { [cid(4)]: cid(1), [cid(5)]: cid(2) } },
    [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: false },
  });
  assert.equal(NEAR_EMPTY_CHAPTERS, 1);

  // Without the chapter lists nothing is "the same": the saga copy (two chapters) is left alone.
  assert.deepEqual(duplicateDecisions(groups, new Map()), { [WORLD_COPY.id]: { keep: WORLD_KEPT.id, same: false } });
  // Two one-chapter novels with different chapters: neither is near-empty next to the other.
  const pair = titleGroups([{ ...catalogEntry(WORLD_KEPT), chapters: 1 }, catalogEntry(WORLD_COPY)]);
  assert.deepEqual(duplicateDecisions(pair, new Map([[WORLD_KEPT.id, [{ id: cid(6), title: "«في عالمٍ آخر»" }]], [WORLD_COPY.id, [{ id: cid(8), title: "نبدٱ من جديد" }]]])), {});
});

test("pages: the same-content copy points at the kept novel and chapters by canonical, the near-empty copy is noindex, the rest unchanged", async () => {
  const api = fakeApi(ALL);
  try {
    const copy = await call(novelUrl(SAGA_COPY));
    const copyHtml = await copy.text();
    assert.equal(copy.status, 200);
    // A canonical only: Google advises against combining it with noindex.
    assert.equal(/noindex/.test(copy.headers.get("X-Robots-Tag") || ""), false);
    assert.equal(canonical(copyHtml), `${SITE}${novelUrl(SAGA_KEPT)}`);
    assert.equal(meta(copyHtml, "og:url"), `${SITE}${novelUrl(SAGA_KEPT)}`);

    const chapter = await call(novelUrl(SAGA_COPY, cid(5)));
    const chapterHtml = await chapter.text();
    assert.equal(/noindex/.test(chapter.headers.get("X-Robots-Tag") || ""), false);
    assert.equal(canonical(chapterHtml), `${SITE}${novelUrl(SAGA_KEPT, cid(2))}`);

    const nearEmpty = await call(novelUrl(WORLD_COPY));
    assert.equal(nearEmpty.headers.get("X-Robots-Tag"), "noindex, follow");
    assert.equal(canonical(await nearEmpty.text()), `${SITE}${novelUrl(WORLD_COPY)}`);
    // Its chapter is its own text: unchanged.
    const ownChapter = await call(novelUrl(WORLD_COPY, cid(8)));
    assert.equal(ownChapter.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.equal(canonical(await ownChapter.text()), `${SITE}${novelUrl(WORLD_COPY, cid(8))}`);

    for (const kept of [SAGA_KEPT, WORLD_KEPT, TITLE_KEPT, TITLE_OTHER]) {
      const response = await call(novelUrl(kept));
      assert.equal(response.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large", kept.slug);
      assert.equal(canonical(await response.text()), `${SITE}${novelUrl(kept)}`, kept.slug);
    }
    // Other novel pages don't link a copy: «روايات أخرى نشرها Rose» on the kept novel is empty.
    const keptHtml = await (await call(novelUrl(WORLD_KEPT))).text();
    assert.equal(keptHtml.includes(encodeURIComponent(WORLD_COPY.slug)), false);
    assert.equal(keptHtml.includes(encodeURIComponent(SAGA_COPY.slug)), false);
  } finally { api.restore(); }
});

test("no extra API call per page: the decision comes from the cached novel list", async () => {
  const api = fakeApi(ALL);
  try {
    await call(novelUrl(SAGA_KEPT)); // builds and caches the novel list
    await call(novelUrl(SAGA_COPY, cid(5))); // and the copy's «روايات مشابهة» (the reader's requests, kept an hour)
    api.clear();
    await call(novelUrl(SAGA_COPY));
    assert.deepEqual(api.apiRequests().sort(), [
      `/api/novel/${SAGA_COPY.slug}`,
      `/api/novel/${SAGA_COPY.id}/chapter`,
      `/api/novels/${SAGA_COPY.id}/entities?pageNumber=1&pageSize=100`,
    ].sort());
    api.clear();
    await call(novelUrl(SAGA_COPY, cid(4)));
    assert.deepEqual(api.apiRequests().sort(), [
      `/api/novel/${SAGA_COPY.slug}`,
      `/api/novel/${SAGA_COPY.id}/chapter`,
      `/api/novel/${SAGA_COPY.id}/chapter/${cid(4)}`,
    ].sort());
  } finally { api.restore(); }
});

test("the sitemap leaves out the noindex copies and the copy's chapters that point at the kept ones", async () => {
  const api = fakeApi(ALL);
  try {
    const xml = await (await call("/sitemap.xml")).text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const has = (path) => locs.includes(`${SITE}${path}`);
    assert.equal(has(novelUrl(SAGA_COPY)), false);
    assert.equal(has(novelUrl(SAGA_COPY, cid(4))), false);
    assert.equal(has(novelUrl(SAGA_COPY, cid(5))), false);
    assert.equal(has(novelUrl(WORLD_COPY)), false);
    assert.equal(has(novelUrl(WORLD_COPY, cid(8))), true); // its own chapter
    for (const kept of [SAGA_KEPT, WORLD_KEPT, TITLE_KEPT, TITLE_OTHER]) assert.equal(has(novelUrl(kept)), true, kept.slug);
    assert.equal(has(novelUrl(SAGA_KEPT, cid(1))), true);
    assert.equal(has(novelUrl(EMPTY_COPY)), false); // no chapters: never listed
  } finally { api.restore(); }
});
