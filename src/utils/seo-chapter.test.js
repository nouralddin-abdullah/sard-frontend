// Unit tests for the chapter page's shared SEO helpers (src/utils/seo.js), which the reader page and the SEO worker
// both use (Phase 1C): npm run test:unit. The worker's own tests (cloudflare-worker/tests) check its pages with them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { breadcrumbListJsonLd, chapterJsonLd, chapterPageTitle } from "./seo.js";

const novel = { title: "ظل الأمير الأخير", author: { userName: "layla noor", displayName: "ليلى نور" } };
const chapter = { title: "الفصل الثاني: الصحراء الحمراء", isLocked: false };

test("the title tag is the worker's: «{chapter} - {novel} | سرد»", () => {
  assert.equal(chapterPageTitle({ chapter, novel }), "الفصل الثاني: الصحراء الحمراء - ظل الأمير الأخير | سرد");
  // The novel's name as its writer typed it, a status included, and whole at any length.
  assert.equal(
    chapterPageTitle({ chapter: { title: "البارت الحادي عشر" }, novel: { title: "روح ملاكي ( جاري تعديل السرد )" } }),
    "البارت الحادي عشر - روح ملاكي ( جاري تعديل السرد ) | سرد"
  );
  const long = "حكاية طويلة جداً عن مدينة بعيدة وأناس كثيرين لا يعرفون بعضهم أبداً 💫 ...";
  assert.equal(chapterPageTitle({ chapter, novel: { title: long } }), `${chapter.title} - ${long} | سرد`);
});

test("Chapter JSON-LD as the worker writes it", () => {
  const url = "https://www.sardnovels.com/novel/x/chapter/y";
  const data = JSON.parse(
    JSON.stringify(
      chapterJsonLd({ chapter, novel, url, novelUrl: "https://www.sardnovels.com/novel/x", position: 2, published: "2026-06-10T09:00:00.000Z", modified: null })
    )
  );
  assert.deepEqual(data, {
    "@context": "https://schema.org",
    "@type": "Chapter",
    name: chapter.title,
    url,
    position: 2,
    inLanguage: "ar",
    author: { "@type": "Person", name: "ليلى نور", url: "https://www.sardnovels.com/profile/layla%20noor" },
    isPartOf: { "@type": "Book", name: novel.title, url: "https://www.sardnovels.com/novel/x" },
    isAccessibleForFree: true,
    datePublished: "2026-06-10T09:00:00.000Z",
  });
  // Not listed (a draft): no position; locked: not free; no author account: no profile link.
  const draft = JSON.parse(JSON.stringify(chapterJsonLd({ chapter: { ...chapter, isLocked: true }, novel: { title: "ر" }, url, position: null })));
  assert.equal(draft.position, undefined);
  assert.equal(draft.isAccessibleForFree, false);
  assert.deepEqual(draft.author, { "@type": "Person", name: "" });
});

test("BreadcrumbList: سرد first, then the trail", () => {
  assert.deepEqual(breadcrumbListJsonLd([{ name: "ر", url: "https://www.sardnovels.com/novel/x" }]), {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "سرد", item: "https://www.sardnovels.com/" },
      { "@type": "ListItem", position: 2, name: "ر", item: "https://www.sardnovels.com/novel/x" },
    ],
  });
});
