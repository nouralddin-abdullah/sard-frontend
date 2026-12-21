// Unit tests for the links the app's pages and the SEO worker share (SEO S6): the genre page's sentence and shelves, a
// chapter's «روايات مشابهة», the novel page's «آخر تحديث», the wiki's h1 and Sard's social accounts. npm run test:unit;
// the worker's tests (cloudflare-worker/tests/genre-chapter-and-novel-links.mjs) check its pages with the same helpers.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SOCIAL_ACCOUNTS,
  SOCIAL_LINK_REL,
  SOCIAL_LINK_TARGET,
  socialFollowLine,
  socialLinkLabel,
} from "../constants/social.js";
import { latestChapterDate } from "./chapter-date.js";
import {
  ANDROID_APP_LISTING,
  CHAPTER_SIMILAR_LINKS,
  GENRE_COMPLETE_ASKED,
  GENRE_COMPLETE_LINKS,
  NEWEST_GENRE_LINKS,
  RECOMMENDATIONS,
  authorWorksPath,
  chapterSimilarNovels,
  chapterSimilarShelf,
  completeNotListed,
  genreCompleteHeading,
  genreCompleteQuery,
  genreMostRead,
  genreNewestHeading,
  newestNotListed,
  organizationJsonLd,
  recommendationsPath,
  wikiHeading,
  wikiPageTitle,
} from "./seo.js";

const novel = (n, extra = {}) => ({ id: `ID-${n}`, slug: `abc0${n}-رواية-${n}`, title: `ظل ${n}`, totalViews: 100 - n, ...extra });

test("the genre's headings use its phrase: «أحدث روايات …» and «… مكتملة على سرد»", () => {
  assert.equal(genreNewestHeading("رومانسية"), "أحدث روايات رومانسية");
  assert.equal(genreCompleteHeading("رومانسية"), "روايات رومانسية مكتملة على سرد");
  assert.equal(genreCompleteHeading("خيال علمي"), "روايات خيال علمي مكتملة على سرد");
});

test("the complete novels are one request: page 1, most read first, the novels marked complete, room for 8 past the 20 listed", () => {
  assert.equal(GENRE_COMPLETE_LINKS, 8);
  assert.equal(GENRE_COMPLETE_ASKED, 28);
  assert.equal(genreCompleteQuery(), "PageNumber=1&PageSize=28&Sorting=popular&IsCompleted=true");
});

test("the complete shelf: the first 8 with a slug the page doesn't list (ids in any case), in the API's order", () => {
  const complete = Array.from({ length: 14 }, (_, i) => novel(i + 1));
  complete[4].slug = "";
  const listed = [{ id: "id-1" }, { id: "ID-3" }, { id: "id-9" }];
  assert.deepEqual(completeNotListed(complete, listed).map((n) => n.id), ["ID-2", "ID-4", "ID-6", "ID-7", "ID-8", "ID-10", "ID-11", "ID-12"]);
  // Fewer when there aren't more; none when all are listed; nothing to show from nothing.
  assert.deepEqual(completeNotListed(complete.slice(0, 3), listed).map((n) => n.id), ["ID-2"]);
  assert.deepEqual(completeNotListed(complete.slice(0, 1), listed), []);
  assert.deepEqual(completeNotListed(undefined, listed), []);
  assert.equal(completeNotListed(complete, undefined).length, 8);
});

test("the most-read sentence names the first three novels with reads, as their writers typed the titles", () => {
  const popular = [
    novel(1, { title: "ظل الأمير ( مكتملة )" }),
    novel(2, { totalViews: 0 }),
    novel(3, { slug: "" }),
    novel(4),
    novel(5),
    novel(6),
  ];
  assert.deepEqual(genreMostRead("رومانسية", popular), {
    lead: "أكثر روايات رومانسية قراءة على سرد: ",
    novels: [
      { slug: "abc01-رواية-1", title: "ظل الأمير ( مكتملة )" },
      { slug: "abc04-رواية-4", title: "ظل 4" },
      { slug: "abc05-رواية-5", title: "ظل 5" },
    ],
  });
  assert.equal(genreMostRead("رومانسية", [novel(1, { totalViews: 0 })]), null);
  assert.equal(genreMostRead("رومانسية", undefined), null);
  // A novel known to have no published chapter is passed over; a count the list doesn't send counts as read.
  assert.deepEqual(
    genreMostRead("رعب", [novel(1, { chapterCount: 0 }), novel(2, { chapterCount: 4 }), novel(3, { chapterCount: null }), novel(4)]).novels.map((n) => n.title),
    ["ظل 2", "ظل 3", "ظل 4"]
  );
  assert.equal(genreMostRead("رعب", [novel(1, { chapterCount: 0 })]), null);
  // One or two novels with reads: named alone.
  assert.equal(genreMostRead("رعب", [novel(1)]).novels.length, 1);
});

test("the newest novels leave out those the page lists (ids in any case), from the first six", () => {
  const newest = Array.from({ length: 8 }, (_, i) => novel(i + 1));
  const listed = [{ id: "id-2" }, { id: "ID-7" }];
  assert.equal(NEWEST_GENRE_LINKS, 6);
  assert.deepEqual(
    newestNotListed(newest, listed).map((n) => n.id),
    ["ID-1", "ID-3", "ID-4", "ID-5", "ID-6"]
  );
  assert.deepEqual(newestNotListed(undefined, listed), []);
  assert.equal(newestNotListed(newest, undefined).length, 6);
});

test("a chapter's «روايات مشابهة»: three in a row from the novel's list, where the chapter's id says, going round", () => {
  const similar = Array.from({ length: 8 }, (_, i) => novel(i + 1));
  const picked = chapterSimilarNovels(similar, "6F0E3A1B-0000-4000-8000-000000000001");
  assert.equal(picked.length, CHAPTER_SIMILAR_LINKS);
  const start = similar.indexOf(picked[0]);
  assert.deepEqual(picked, [0, 1, 2].map((i) => similar[(start + i) % similar.length]));
  // The id's case doesn't matter (the API's ids are lower case, a typed address may not be).
  assert.deepEqual(chapterSimilarNovels(similar, "6f0e3a1b-0000-4000-8000-000000000001"), picked);
  // Different chapters spread over the list.
  const firsts = new Set(Array.from({ length: 12 }, (_, i) => chapterSimilarNovels(similar, `chapter-${i}`)[0].id));
  assert.ok(firsts.size > 3);
  // Three or fewer: all of them, in order; nothing: nothing.
  assert.deepEqual(chapterSimilarNovels(similar.slice(0, 2), "x"), similar.slice(0, 2));
  assert.deepEqual(chapterSimilarNovels(undefined, "x"), []);
});

test("a chapter's «روايات مشابهة» from the reader's answers: the recommendations less the account's novels, then the chapter's three", () => {
  // The two requests, the app's and the worker's alike.
  assert.equal(RECOMMENDATIONS, 12);
  assert.equal(recommendationsPath("n-1"), "/api/novel/n-1/recommendations?count=12");
  assert.equal(recommendationsPath("n-1", 7), "/api/novel/n-1/recommendations?count=7");
  assert.equal(authorWorksPath("a-1"), "/api/myworks/user/a-1?pageNumber=1&pageSize=50");

  const item = (i, extra = {}) => ({ id: `R-${i}`, slug: `r${i}-رواية`, title: `رواية ${i}`, chapterCount: 3, ...extra });
  const novel = { id: "N-0", author: { id: "a-1" } };
  const recommendations = [
    item(1), item(2), item(3, { chapterCount: 0 }), item(4), item(5, { isDraft: true }), item(6), item(7, { title: "  " }),
    item(8), item(9), item(10), item(11),
  ];
  // The account's novels: one recommended (left out), the novel itself, one without chapters (not on her shelf).
  const works = [{ ...item(4), id: "r-4" }, { id: "n-0", slug: "n0", title: "هي", chapterCount: 2 }, item(9, { chapterCount: 0 })];
  // The novel page's six: 1, 2, 6, 8, 9, 10 (3, 5, 7 not readable, 4 hers); 9 stays: it isn't on her shelf.
  const six = ["R-1", "R-2", "R-6", "R-8", "R-9", "R-10"];
  for (const chapterId of ["c-1", "c-2", "C-3", "c-4", "c-5"]) {
    const picked = chapterSimilarShelf({ recommendations, works, novel, chapterId });
    assert.deepEqual(picked, chapterSimilarNovels(six.map((id) => recommendations.find((n) => n.id === id)), chapterId));
    assert.equal(picked.length, CHAPTER_SIMILAR_LINKS);
  }
  // No account to ask (no author id): nothing left out but the unreadable; no answer: nothing.
  assert.deepEqual(
    chapterSimilarShelf({ recommendations, works: [], novel: { id: "N-0" }, chapterId: "c-1" }),
    chapterSimilarNovels([1, 2, 4, 6, 8, 9].map((i) => item(i)), "c-1")
  );
  assert.deepEqual(chapterSimilarShelf({ recommendations: undefined, works: [], novel, chapterId: "c-1" }), []);
});

test("the wiki's h1 names the novel, and its title is the h1 and the site", () => {
  assert.equal(wikiHeading("ثورة في العالم المظلم"), "موسوعة رواية ثورة في العالم المظلم");
  assert.equal(wikiPageTitle("ثورة في العالم المظلم"), "موسوعة رواية ثورة في العالم المظلم | سرد");
});

test("the novel's last update is its newest published chapter (publishedAt, else createdAt), in UTC", () => {
  const chapters = [
    { publishedAt: "2026-12-01T10:00:00", createdAt: "2026-11-01T10:00:00" },
    { publishedAt: null, createdAt: "2026-12-17T23:30:00" },
    { publishedAt: "2026-12-10T08:00:00Z" },
  ];
  assert.equal(latestChapterDate(chapters), "2026-12-17T23:30:00.000Z");
  assert.equal(latestChapterDate([]), null);
  assert.equal(latestChapterDate(undefined), null);
});

test("the Organization's sameAs: the Play listing, then the three official accounts", () => {
  assert.deepEqual(organizationJsonLd().sameAs, [
    ANDROID_APP_LISTING,
    "https://www.facebook.com/1481346861737803",
    "https://www.instagram.com/sardnovels/",
    "https://www.tiktok.com/@sardnovels",
  ]);
});

test("the social links: Arabic names, a new tab with rel=me, and the /about sentence", () => {
  assert.deepEqual(SOCIAL_ACCOUNTS.map(socialLinkLabel), ["سرد على فيسبوك", "سرد على إنستغرام", "سرد على تيك توك"]);
  assert.equal(SOCIAL_LINK_TARGET, "_blank");
  assert.equal(SOCIAL_LINK_REL, "me noopener");
  const line = socialFollowLine();
  assert.equal(line.map((part) => (typeof part === "string" ? part : part.name)).join(""), "تابع سرد على فيسبوك وإنستغرام وتيك توك.");
  assert.deepEqual(line.filter((part) => typeof part !== "string"), SOCIAL_ACCOUNTS);
});
