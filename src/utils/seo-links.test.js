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
  GENRE_COMPLETE_LINKS,
  NEWEST_GENRE_LINKS,
  chapterSimilarNovels,
  genreCompleteHeading,
  genreCompleteQuery,
  genreMostRead,
  genreNewestHeading,
  newestNotListed,
  organizationJsonLd,
  wikiHeading,
  wikiPageTitle,
} from "./seo.js";

const novel = (n, extra = {}) => ({ id: `ID-${n}`, slug: `abc0${n}-رواية-${n}`, title: `ظل ${n}`, totalViews: 100 - n, ...extra });

test("the genre's headings use its phrase: «أحدث روايات …» and «… مكتملة على سرد»", () => {
  assert.equal(genreNewestHeading("رومانسية"), "أحدث روايات رومانسية");
  assert.equal(genreCompleteHeading("رومانسية"), "روايات رومانسية مكتملة على سرد");
  assert.equal(genreCompleteHeading("خيال علمي"), "روايات خيال علمي مكتملة على سرد");
});

test("the complete novels are one request: page 1, most read first, the novels marked complete", () => {
  assert.equal(GENRE_COMPLETE_LINKS, 8);
  assert.equal(genreCompleteQuery(), "PageNumber=1&PageSize=8&Sorting=popular&IsCompleted=true");
});

test("the most-read sentence names the first three novels with reads, by their displayed titles", () => {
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
      { slug: "abc01-رواية-1", title: "ظل الأمير" },
      { slug: "abc04-رواية-4", title: "ظل 4" },
      { slug: "abc05-رواية-5", title: "ظل 5" },
    ],
  });
  assert.equal(genreMostRead("رومانسية", [novel(1, { totalViews: 0 })]), null);
  assert.equal(genreMostRead("رومانسية", undefined), null);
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
