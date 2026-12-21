// SEO S5 (P2-3's profile rule, P3-5): a profile whose novels have no published chapter and whose member says nothing
// about themselves is noindex; a throwaway bio gives way to the description listing the author's novels; Sard's own
// account is the home page's Organization, not a Person. The app's profile page uses the same helpers.
import test from "node:test";
import assert from "node:assert/strict";
import { PROFILE_BIO_MIN_LETTERS, isDescriptiveBio, isIndexableProfile, profileDescription } from "../../src/utils/seo.js";
import { NOVELS, SITE, call, fakeApi, jsonLd, meta, title } from "./helpers/fake-api.mjs";
import { schemaProblems } from "./helpers/schema-org.mjs";

const LONG_BIO = "كاتبة تكتب الفانتازيا العربية منذ سنوات، وتحب الأساطير القديمة والصحراء.";

test("a bio says something from 20 letters on; emoji and decoration don't count", () => {
  assert.equal(PROFILE_BIO_MIN_LETTERS, 20);
  for (const bio of ["١٢ يوم وهختفي", "كاتب .", "🦋🪐", " 🫰💜 أهلأ بكم 🌷", "", null]) assert.equal(isDescriptiveBio(bio), false, bio);
  // Short real bios (23 to 39 letters on the live site) say something.
  for (const bio of [LONG_BIO, "أكتب ما أشعر به لأصل إلى قلبك", "كاتبة تكتب بحب شديد عن معانات الانثي", "ب".repeat(20)]) {
    assert.equal(isDescriptiveBio(bio), true, bio);
  }
  assert.equal(isDescriptiveBio(`${"ب".repeat(19)} 🌷🌷🌷🌷🌷`), false);
});

test("the profile description: a bio that says something, else the author's novels, else the bio, else a sentence", () => {
  const novelTitles = ['مملكة سفيد " أول الآثمين"', "روح ملاكي ( جاري تعديل السرد )"];
  assert.equal(
    profileDescription({ name: "نورالدين", userName: "Nouralddin", bio: "١٢ يوم وهختفي", novelTitles }),
    'نورالدين على سرد: مملكة سفيد " أول الآثمين"، روح ملاكي ( جاري تعديل السرد )'
  );
  assert.equal(profileDescription({ name: "ليلى", userName: "layla", bio: LONG_BIO, novelTitles }), LONG_BIO);
  // Not an author: a short bio is still all there is; none at all: the sentence.
  assert.equal(profileDescription({ name: "سارة", userName: "sara", bio: "قارئة فقط" }), "قارئة فقط");
  assert.equal(profileDescription({ name: "سارة", userName: "sara", bio: " " }), "سارة (@sara) على سرد، منصة القراءة والكتابة العربية.");
});

test("which profiles are worth a search result", () => {
  const read = { chapterCount: 3 };
  const unread = { chapterCount: 0 };
  assert.equal(isIndexableProfile({ novels: [unread, read], novelCount: 2 }), true);
  assert.equal(isIndexableProfile({ novels: [unread], novelCount: 1, bio: "" }), false);
  assert.equal(isIndexableProfile({ novels: [unread], novelCount: 1, bio: "١٢ يوم وهختفي" }), false);
  assert.equal(isIndexableProfile({ novels: [unread], novelCount: 1, bio: LONG_BIO }), true, "a bio that says something");
  assert.equal(isIndexableProfile({ novels: [], novelCount: 0, bio: LONG_BIO }), false, "not an author");
  // Unknown: more novels than the page read, or no chapter count: indexable rather than lose a real author.
  assert.equal(isIndexableProfile({ novels: [unread], novelCount: 2 }), true);
  assert.equal(isIndexableProfile({ novels: [{ title: "x" }], novelCount: 1 }), true);
  // A draft never counts.
  assert.equal(isIndexableProfile({ novels: [{ ...read, isDraft: true }], novelCount: 0 }), false);
});

const author = (userName, extra = {}) => ({ userName, displayName: `كاتب ${userName}`, ...extra });
const novel = (id, userName, chapters, extra = {}) => ({
  id, slug: `${id.slice(0, 5)}-رواية-${userName}`, title: `حكاية ${userName}`, status: "Ongoing", summary: "ملخص.",
  author: author(userName, extra.author), genresList: [{ slug: "drama", name: "Drama" }],
  chapters: chapters ? [{ id: `${id.slice(0, 8)}-0000-4000-8000-000000000001`, title: "فصل", paragraphs: [{ orderIndex: 0, content: "نص الفصل." }] }] : [],
});

test("worker: a profile whose only novel has no chapter is noindex, unless its bio says something", async () => {
  const api = fakeApi([
    novel("aa110000-0000-4000-8000-000000000000", "empty_writer", false),
    novel("aa220000-0000-4000-8000-000000000000", "bio_writer", false, { author: { bio: LONG_BIO } }),
    novel("aa330000-0000-4000-8000-000000000000", "real_writer", true, { author: { bio: "١٢ يوم وهختفي" } }),
  ]);
  try {
    const empty = await call("/profile/empty_writer");
    const emptyHtml = await empty.text();
    assert.equal(empty.status, 200);
    assert.equal(empty.headers.get("X-Robots-Tag"), "noindex, follow");
    assert.equal(title(emptyHtml), "روايات كاتب empty_writer | سرد");

    const withBio = await call("/profile/bio_writer");
    assert.equal(withBio.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.equal(meta(await withBio.text(), "description"), LONG_BIO);

    const real = await call("/profile/real_writer");
    assert.equal(real.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    // The throwaway bio gives way to the novels; the page still shows the bio itself.
    const realHtml = await real.text();
    assert.equal(meta(realHtml, "description"), "كاتب real_writer على سرد: حكاية real_writer");
    assert.ok(realHtml.includes("<p>١٢ يوم وهختفي</p>"));
  } finally { api.restore(); }
});

test("worker: Sard's own account is the home page's Organization (same @id), every other profile a Person", async () => {
  const official = novel("bb110000-0000-4000-8000-000000000000", "sardnovels-official", true);
  official.author.displayName = "Sard Novels";
  const api = fakeApi([official, NOVELS.revolution]);
  try {
    const page = jsonLd(await (await call("/profile/sardnovels-official")).text()).find((b) => b["@type"] === "ProfilePage");
    const home = jsonLd(await (await call("/")).text()).find((b) => b["@type"] === "Organization");
    assert.equal(page.mainEntity["@type"], "Organization");
    assert.equal(page.mainEntity["@id"], `${SITE}/#organization`);
    assert.equal(page.mainEntity["@id"], home["@id"]);
    assert.equal(page.mainEntity.name, home.name);
    assert.equal(page.mainEntity.url, home.url);
    assert.equal(page.mainEntity.agentInteractionStatistic.userInteractionCount, 1);
    assert.equal(page.url, `${SITE}/profile/sardnovels-official`);
    assert.deepEqual(schemaProblems(page), []);

    const person = jsonLd(await (await call("/profile/Writer_A")).text()).find((b) => b["@type"] === "ProfilePage");
    assert.equal(person.mainEntity["@type"], "Person");
    assert.equal(person.mainEntity["@id"], undefined);
  } finally { api.restore(); }
});
